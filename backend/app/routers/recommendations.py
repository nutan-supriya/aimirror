import os
import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import google.generativeai as genai

router = APIRouter()

genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

# 1. Update Models to gracefully accept React's exact payload structure
class SkinData(BaseModel):
    toneCategory: str
    undertone: str
    confidence: Optional[float] = None
    hexColor: Optional[str] = None

class FaceData(BaseModel):
    estimatedShape: str
    confidence: Optional[float] = None

class VisibleSkinData(BaseModel):
    overallConfidence: Optional[float] = None
    # Accept a list of dictionaries to prevent 422 validation errors
    concerns: List[Dict[str, Any]] 

class RecommendationRequest(BaseModel):
    skin: SkinData
    face: FaceData
    visibleSkin: VisibleSkinData


def _fallback_recommendations(payload: RecommendationRequest) -> list[dict[str, str]]:
    recommendations = [
        {"id": "hydration", "title": "Use a gentle hydrating cleanser and barrier-supporting moisturizer."},
        {"id": "spf", "title": "Apply broad-spectrum SPF 30 or higher every morning."},
        {"id": "consultation", "title": f"Ask your stylist for an {payload.face.estimatedShape} face-shape look consultation."},
    ]
    return recommendations


@router.post("/api/recommendations")
async def generate_recommendations(payload: RecommendationRequest):
    concern_list = [item.get("concern", "") for item in payload.visibleSkin.concerns]
    concerns_text = ", ".join(filter(None, concern_list)) if concern_list else "None"

    prompt = f"""
    You are an expert, high-end salon beauty consultant. 
    Analyze the following client profile:
    - Skin Tone: {payload.skin.toneCategory} ({payload.skin.undertone} undertone)
    - Face Shape: {payload.face.estimatedShape}
    - Visible Concerns: {concerns_text}

    Provide exactly 3 personalized beauty or skincare recommendations. 
    Return ONLY a valid JSON array of objects, where each object has an "id" (string) and a "title" (string).
    Do not include markdown formatting, code blocks, or backticks. Output raw JSON only.
    """
    
    try:
        # 1. Ask Google for the exact models your API key is allowed to use
        available_models = [
            m.name for m in genai.list_models() 
            if 'generateContent' in m.supported_generation_methods
        ]
        
        # Print to your Python terminal so you can see your permissions
        print(f"\n--- AVAILABLE MODELS FOR YOUR KEY ---\n{available_models}\n")
        
        if not available_models:
            raise Exception("Your API key does not have access to any text generation models.")
            
        # 2. Automatically select the safest available model
        target_model = available_models[0].replace("models/", "")
        
        for m in available_models:
            if "gemini-3.6-flash" in m and "vision" not in m:
                target_model = m.replace("models/", "")
                break

        for m in available_models:
            if "gemini-3.5-flash" in m and "vision" not in m:
                target_model = m.replace("models/", "")
                break
                
        print(f"--- USING MODEL: {target_model} ---\n")
        
        # 3. Generate content
        model = genai.GenerativeModel(target_model)
        response = model.generate_content(prompt)
        
        # 4. Clean formatting
        clean_text = response.text.strip()
        if clean_text.startswith("```json"):
            clean_text = clean_text[7:]
        elif clean_text.startswith("```"):
            clean_text = clean_text[3:]
            
        if clean_text.endswith("```"):
            clean_text = clean_text[:-3]
            
        recommendations = json.loads(clean_text.strip())
            
        return {"recommendations": recommendations}
        
    except Exception as e:
        print(f"Recommendation provider unavailable: {str(e)}")
        return {"recommendations": _fallback_recommendations(payload), "source": "fallback"}

# @router.post("/api/recommendations")
# async def generate_recommendations(payload: RecommendationRequest):
#     # Safely extract just the string names from the complex concern objects
#     concern_list = [item.get("concern", "") for item in payload.visibleSkin.concerns]
#     concerns_text = ", ".join(filter(None, concern_list)) if concern_list else "None"

#     prompt = f"""
#     You are an expert, high-end salon beauty consultant. 
#     Analyze the following client profile:
#     - Skin Tone: {payload.skin.toneCategory} ({payload.skin.undertone} undertone)
#     - Face Shape: {payload.face.estimatedShape}
#     - Visible Concerns: {concerns_text}

#     Provide exactly 3 personalized beauty or skincare recommendations. 
#     Return a JSON array of objects, where each object has an "id" (string) and a "title" (string).
#     """
    
#     try:
#         model = genai.GenerativeModel('gemini-1.5-flash-latest')
        
#         response = model.generate_content(
#             prompt,
#             generation_config=genai.GenerationConfig(response_mime_type="application/json")
#         )
        
#         recommendations = json.loads(response.text)
#         return {"recommendations": recommendations}
        
#     except Exception as e:
#         raise HTTPException(status_code=500, detail=str(e))