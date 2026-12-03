from email.mime import image

from fastapi import FastAPI, Form, UploadFile, File
from fastapi.staticfiles import StaticFiles
import FaceDetection
import FaceRecognition
import EmbeddingSaveToDB

app = FastAPI()
detector = FaceDetection.faceDetection()
recognizer = FaceRecognition.face_recognition()
emb = EmbeddingSaveToDB.embedding_save_to_db()

@app.post("/detect")
async def detect(image: UploadFile = File(...)):
    image_bytes = await image.read()
    img = detector.img_bytes_process(image_bytes)
    try:
        crop = detector.detect(img)
    except ValueError as e:
        return{"rosto_detectado": False, "reconhecido": False, "mensagem": str(e)}

    if crop is None:
        return {"rosto_detectado": False, "reconhecido": False, "mensagem": "Nenhum rosto detectado na imagem."}

    
    register = emb.embedding_onlineTest.get("Luis")

    if register is None:
        return {"rosto_detectado": False, "reconhecido": False, "mensagem": "Nenhum rosto registrado para comparação."}
    
    if recognizer.faces_comparation(crop, register["embedding"]):
        return {"rosto_detectado": True, "reconhecido": True, "mensagem": None}
    else:
        return {"rosto_detectado": True, "reconhecido": False, "mensagem": None}



@app.post("/register") #Quer ver, vai dar erro pq está na mesma rota do detect
async def register(imageArray: list[UploadFile] = File(...), name: str = Form(...)):

    img_crop = []
   
    for i in imageArray:

        img_bytes = await i.read()

        img = detector.img_bytes_process(img_bytes)
        if img is None:
            return {"rosto_detectado": False, "rosto_registrado": False, "mensagem": "Houve um erro em processar a imagem"}

        try:
            crop = detector.detect(img)

        except ValueError as e:
        
            return {"rosto_detectado": False, "rosto_registrado": False, "mensagem": str(e)}
        
        if crop is None:
            return {"rosto_detectado": False, "rosto_registrado": False, "mensagem": "Nenhum rosto detectado na imagem."}

        img_crop.append(crop)

    try:
        emb.save_embedding(name, img_crop)
        return {"rosto_registrado": True, "rosto_registrado": True, "mensagem": "Rosto registrado com sucesso!"}
    except RuntimeError as e:
        return {"rosto_regisrado": False,  "rosto_registrado": False, "mensagem": str(e)}
    
app.mount("/", StaticFiles(directory="static", html=True), name="static")

