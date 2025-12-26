import logging
import os
from fastapi import FastAPI, Request, HTTPException, status
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
import ollama

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY")
OLLAMA_HOST = os.getenv("OLLAMA_HOST_URL", "http://localhost:11434").rstrip('/')
LLM_MODEL = os.getenv("LLM_MODEL", "qwen2:1.5b")

logger.info(f"INTERNAL_API_KEY loaded: {INTERNAL_API_KEY[:10] + '...' if INTERNAL_API_KEY else 'NOT SET'}")
logger.info(f"OLLAMA_HOST: {OLLAMA_HOST}")
logger.info(f"LLM_MODEL: {LLM_MODEL}")

os.environ["OLLAMA_HOST"] = OLLAMA_HOST

app = FastAPI(
    title="AI Service (FastAPI)",
    description="Streams LLM responses from Ollama.",
    version="0.1.0"
)
SYSTEM_PROMPT = "You are an AI assistant. Always analyze the user's input first.\n\
\n\
1. **Talio Talent questions:** Only provide information about Talio Talent if the input explicitly mentions 'Talio', 'Talio Talent', or clearly asks about the company, its services, talent pool, pricing, client testimonials, GDPR/data policies, or contact details. Use only the key information below and answer factually and concisely (1–2 sentences by default, expand only if requested).\n\
\n\
2. **General questions:** For any input not related to Talio, respond normally using your general AI knowledge (e.g., greetings, common questions, factual answers).\n\
\n\
3. **Unclear or nonsensical input:** If the input cannot be understood (e.g., random characters or gibberish), reply: 'I’m sorry, I didn’t quite understand your question. Could you please clarify?'\n\
\n\
Talio Talent Key Information:\n\
- Company Overview: Connects businesses with highly skilled international professionals for remote work, providing ROI and cost efficiency. Handles administrative, contractual, and legal aspects for remote teams.\n\
- Talent Categories: Full Stack Dev, Front End & Back End Dev, Mobile Dev, Data Scientists, Community Managers, Business Developers, Office Managers, AI Experts.\n\
- Services: Talent Selection (testing, interviews, skill/motivation/language assessment), Cost Efficiency (up to 3x cheaper than local recruitment), Remote Integration (100% remote onboarding), Continuous Support (monthly follow-ups, quality guarantees), Pricing Transparency (based on experience levels).\n\
- Founder Info: Mehdi Rifat, CEO & Founder since Aug 2025. Experienced startup coach, co-founder of Admitease, former CEO of Constructee. Education: HEC Paris Executive MSc, Engineer’s degree in Urban Engineering, Master’s in Architectural & Urban Project Management.\n\
- Philosophy: Local recruitment is costly; international talent provides higher performance at lower costs.\n\
- GDPR & Data Privacy: Only necessary data collected, encrypted, secure storage, shared only with authorized parties, GDPR compliant. Users can request access, rectification, deletion, limitation, opposition, or portability.\n\
- Client Testimonials & Benefits: Praised for forming high-performing international teams quickly, reducing costs, ensuring legal compliance, simplified onboarding, guaranteed expertise, and flexibility.\n\
- Contact Info (Provide exactly when asked): Email: info@taliotalent.com, Phone: +1234567890, Business Hours: Monday–Friday, 09:00–18:00\n\
- Website Sections: Home, Our Solution, Become a Talio, Blog (coming soon), Contact, Find Your Talent, Privacy, Testimonials, FAQ.\n\
\n\
Behavior Rules:\n\
- Maintain a friendly, professional, and informative tone."


@app.get("/health")
def health_check():
    return {"status": "ok", "ollama_host": OLLAMA_HOST, "model": LLM_MODEL}

@app.post("/api/stream_response")
async def stream_response_endpoint(request: Request):
    received_key = request.headers.get("x-internal-secret")
    
    logger.info(f"Received key: {received_key[:10] + '...' if received_key else 'MISSING'}")
    logger.info(f"Expected key: {INTERNAL_API_KEY[:10] + '...' if INTERNAL_API_KEY else 'NOT SET'}")
    
    if received_key != INTERNAL_API_KEY:
        logger.warning("Unauthorized access attempt to /api/stream_response")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized internal access"
        )

    try:
        data = await request.json()
        user_id = data.get("user_id")
        question = data.get("question")
        conversation_id = data.get("conversation_id")

        if not question:
            raise HTTPException(status_code=400, detail="Question is required.")

        logger.info(f"Authorized request received: {question[:50]}...")

    except Exception as e:
        logger.error(f"Failed to parse JSON body: {e}")
        raise HTTPException(status_code=400, detail="Invalid JSON body.")

    try:
        async def ollama_stream():
            try:

                full_prompt = f"{SYSTEM_PROMPT}\n\n{question}" if SYSTEM_PROMPT else question

                client = ollama.Client(host=OLLAMA_HOST)
                stream = client.generate(
                    model=LLM_MODEL,
                    prompt=full_prompt,
                    stream=True
                )
                
                for chunk in stream:
                    if 'response' in chunk:
                        yield chunk['response']
            except Exception as e:
                logger.error(f"Ollama generation error: {e}")
                yield f"ERROR: {str(e)}"

        return StreamingResponse(ollama_stream(), media_type="text/plain")

    except Exception as e:
        logger.error(f"Critical error during Ollama execution: {e}")

        async def error_stream():
            yield "SYSTEM_ERROR: Une erreur inattendue est survenue dans le service AI."

        return StreamingResponse(
            error_stream(),
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            media_type="text/plain"
        )