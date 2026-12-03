import cv2 as cv
from yunet import YuNet
import numpy as np
import os


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "face_detection_yunet_2023mar.onnx")

class faceDetection:
   
    def __init__(self, camera_index = 0, camera_index_droid = "http://192.168.0.4:4747/video"):

        
        self.detection_model = YuNet(
            MODEL_PATH, 
            inputSize = [320, 320],
            confThreshold = 0.3,
            nmsThreshold = 0.3,
            backendId=0, 
            topK=5000, 
            )

        #self.cap = cv.VideoCapture(camera_index_droid)

    def img_bytes_process(self, img_bytes):
        frame = cv.imdecode(np.frombuffer(img_bytes, np.uint8), cv.IMREAD_COLOR)

        if frame is None:
            raise ValueError("Erro ao decodificar a imagem.")

        return frame

    def detect(self, frame):
        h, w = frame.shape[:2]
        self.detection_model.setInputSize([w, h])
        faces = self.detection_model.infer(frame) #só para verificar se existe alguma face ou mais de uma

        if len(faces) == 0:
            return None
        elif len(faces) > 1:
            raise ValueError("Mais de uma face detectada, por favor, tente novamente!")

        #Para passar, tem que haver apenas uma face!
        x, y, fw, fh = faces[0][:4].astype(int)
        x, y = max(x, 0), max(y, 0)  # Garantir que as coordenadas estejam dentro dos limites da imagem
        return frame[y:y+fh, x:x+fw]


    
    def face_capture(self, model ,picture_out_path = "picture"):

        face_box = []
        if not self.cap.isOpened():
            raise RuntimeError ("houve algum erro ao tentar acessar a câmera! PS: veja se a camera não está bloqueada Luís do presente.")

        size_set = False
        

        if model == 'register': 
            model = 5
        else:
            model = 1
        while len(face_box) < model:
            print(len(face_box))
            ret, frame = self.cap.read()
            frame = cv.rotate(frame, cv.ROTATE_90_COUNTERCLOCKWISE) #Caso use a droidcam
            
            if not ret:
                break

            if not size_set:
                height, widht = frame.shape[:2]
                self.detection_model.setInputSize([widht, height])
                size_set = True


         
            
            faces = self.detection_model.infer(frame)
            if len(faces) > 1:
                
                raise RuntimeError("Mais de uma face detectada, por favor, tente novamente com apenas uma pessoa na frente da câmera.")

            clean_frame = frame.copy()
            i = 0
            for face in faces: #extrai a posição do rosto

                x, y, fw, fh = face[:4].astype(int)
                cv.rectangle(frame, (x, y), (x + fw, y + fh), (0, 255, 0), 2)
                
                face_crop = clean_frame[y:y+fh, x:x+fw]

            cv.imshow("Detecção facial", frame)
            j = 0

            if cv.waitKey(1) & 0xFF == ord("q"):
                break
            
            elif len(faces) > 0:
                
                x, y, fw, fh = faces[0][:4].astype(int)
                x, y = max(x, 0), max(y, 0) 
                face_box.append(face_crop)
                
                
                
                j += 1

            for i in range(len(face_box)):

                cv.imwrite(f"{picture_out_path}{i}.jpg", face_box[i])

        self.cap.release()
        cv.destroyAllWindows()
    



        
        return face_box

                
        



#if __name__ == "__main__":
    #faceDetection().face_capture(picture_out_path = r"D:\Desktop\FaceReco\picture")