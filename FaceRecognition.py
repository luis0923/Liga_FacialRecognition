from insightface.app import FaceAnalysis
import cv2 as cv
import numpy as np
import FaceDetection

class face_recognition:

    def __init__(self):
        
        self.model = FaceAnalysis(name="buffalo_s", providers=["CPUExecutionProvider"], allowed_modules=["detection", "recognition"])
        self.model.prepare(ctx_id=0, det_size=(320, 320))
        self.FaceDetection = FaceDetection.faceDetection()
        
        


    def embedding_generator(self, img):

        #img = cv.imread(img)
        if img is None:
            raise FileNotFoundError("Houve um erro em processar a imagem")
        
        faces = self.model.get(img)

        if len(faces) == 0:
            raise ValueError("Nenhuma face detectada, imagem saltada.")
            #print("nenhuma face detectada")
            #return None

        maxx = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        
        return maxx.normed_embedding

    def faces_comparation(self, img, embedding_path): # = r"D:\Desktop\FaceReco\Luís_embedding_average.npy"
        #self.face_box = self.FaceDetection.face_capture("comparation")

        #if not self.face_box:
            #raise RuntimeError("Nenhuma amostra capturada.")

        #embedding_database = np.load(embedding_path)
        emb1 = self.embedding_generator(img)
        
        cos_similarity = float(np.dot(emb1, embedding_path))
        if cos_similarity > 0.2:
            print(f" São a mesma pessoa {cos_similarity}")
            return True
        else:
            #print("Pessoa diferente!")
            return False

#if __name__ == "__main__":
    #face_recognition().faces_comparation()