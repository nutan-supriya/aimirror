import os
import base64
import uuid
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

# Create an uploads directory in your project root if it doesn't exist
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

class CapturePayload(BaseModel):
    clientId: str
    imageData: str  # The Base64 string from React (capture.dataUrl)

@router.post("/api/save-capture")
async def save_capture(payload: CapturePayload):
    try:
        # 1. Strip the "data:image/jpeg;base64," metadata prefix
        if "," in payload.imageData:
            _, encoded_data = payload.imageData.split(",", 1)
        else:
            encoded_data = payload.imageData
            
        # 2. Decode the raw Base64 string into bytes
        image_bytes = base64.b64decode(encoded_data)
        
        # 3. Generate a unique filename (e.g., "client123_a1b2c3d4.jpg")
        file_id = uuid.uuid4().hex[:8]
        filename = f"{payload.clientId}_{file_id}.jpg"
        filepath = os.path.join(UPLOAD_DIR, filename)
        
        # 4. Write the binary data to the physical disk
        with open(filepath, "wb") as file:
            file.write(image_bytes)
            
        return {
            "status": "success", 
            "message": "Image saved locally.",
            "filename": filename, 
            "path": filepath
        }
        
    except Exception as e:
        print(f"Storage Error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to process and save the image.")