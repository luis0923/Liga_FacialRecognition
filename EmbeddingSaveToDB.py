import FaceDetection
import FaceRecognition
import numpy as np


class embedding_save_to_db:
    def __init__(self):
        self.face_box = []
        self.embedding_onlineTest = {}
        self.FaceDetection = FaceDetection.faceDetection()
        self.FaceRecognition = FaceRecognition.face_recognition()
        

    def save_embedding(self, name, img_array = []):

        #self.face_box = self.FaceDetection.face_capture("register")
        #if not self.face_box:
            #raise RuntimeError("Nenhuma amostra capturada.")
        embs = []
        for face in img_array:
            try:
                embs.append(self.FaceRecognition.embedding_generator(face))
            except ValueError:
                continue

        if len(embs) < 1:
            raise RuntimeError("Amostras de boa qualidade insuficientes, tente novamente.")

        embedding = np.stack(embs)

        embedding_average = embedding.mean(axis=0)
        embedding_average /= np.linalg.norm(embedding_average)
        
        np.save(rf"D:\Desktop\FaceReco\{name}_embedding_average.npy", embedding_average.astype(np.float32))

        self.embedding_onlineTest[name] = {
            "name": name,
            "embedding": embedding_average.astype(np.float32)
        }

            
#if __name__ == "__main__":
    #embedding_save_to_db().save_embedding("Luís")