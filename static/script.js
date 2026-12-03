const video = document.getElementById('video');
const button_register = document.getElementById('register');const nameBox = document.getElementById('name');
const button_comparation = document.getElementById('comparation');
const status = document.getElementById('status');
const canvas = document.createElement("canvas");

const TOTAL_REGISTER = 5
const TOTAL_COMPARATION = 1
const interval = 500

let stream = null;
//Verificação de permissões da câmera
//faceFunction();




button_comparation.onclick = async () => {
button_comparation.disabled = true;
button_register.disabled = true;

if(!stream)
{
  await camOn();
  await new Promise(r => setTimeout(r, 1000));
}
if (!stream)
{                                    
  button_comparation.disabled = false;
  button_register.disabled = false;
  return;
}

const capturedImages = [];
let attempts = 0;

while(capturedImages.length < TOTAL_COMPARATION)
{
    //Sobreposição da janela de captação de imagens
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.8));
    const formData = new FormData();
    formData.append("image", blob, "capture.jpg");

    try
    {
      const resp = await fetch("/detect", { method: "POST", body: formData }); //Recebe os resultados dos endpoints da API

      const result = await resp.json(); //Transforma a resposta em JSON

      if (result.rosto_detectado)
      {
        if(result.reconhecido)
        {
          status.textContent = "Rosto reconhecido!";
          camOff();
        }
        else
        {
          status.textContent = "Rosto não reconhecido!";
          attempts++;
          if(attempts >= 10)
          {
            camOff();
            status.textContent = "Número máximo de tentativas atingido.";
            break;
          }
        }
      //capturas.push(result);
      //status.textContent = `Capturas: ${capturas.length}/${TOTAL_COMPARATION}`;
      }
      else
      {
        status.textContent = result.mensagem || "Nenhum rosto válido.";
        attempts++;
        if(attempts >= 10)
        {
          camOff();
          status.textContent = "Número máximo de tentativas atingido.";
          break;
          }
      }
    }
    catch (e)
    {
      status.textContent = "Erro ao tentar se comunicar com o servidor.";
      attempts++;
      if(attempts >= 10)
      {
        camOff();
        status.textContent = "Número máximo de tentativas atingido.";
        break;
      }
    }

    await new Promise(r => setTimeout(r, interval));
  }

button_comparation.disabled = false;

};



//Registro do embedding
button_register.onclick = async () =>
{
  button_register.disabled = true;
  button_comparation.disabled = true;

  if(!stream)
  {
    await camOn();
    await new Promise(r => setTimeout(r, 1000));
  }
  if (!stream)
  {                                    
    button_comparation.disabled = false;
    button_register.disabled = false;
    return;
  }

  const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.8));
  const imageArray = new FormData();
  let attempts = 0;
  let frames_captured = 0;

  while(frames_captured <= TOTAL_REGISTER)
  {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);


    
    
    try
    {
      const resp = await fetch("/register", { method: "POST", body: new List(imageArray) });
      const result = await resp.json();
      

      
      if(result.rosto_detectado)
      {
        if(frames_captured == TOTAL_REGISTER)
        {
          if(result.rosto_registrado)
          {
            status.textContent = "Rosto registrado com sucesso!";
            camOff();
            break
          }
          else
          {
            status.textContent = result.mensagem || "Erro ao registrar rosto.";
            frames_captured = 0;
            imageArray.delete("imageArray");
          }

        }
        status.textContent = `Rosto captado com sucesso ${frames_captured}!`;
        imageArray.append("imageArray", blob, `capture${frames_captured}.jpg`);
        frames_captured++;

      }
      else
      {
        status.textContent = 'Nenhum rosto detectado, por favor tente novamente.';
        attempts++;
        if(attempts >= 50)
        {
          camOff();
          status.textContent = "Número máximo de tentativas atingido.";
          break;
        }
      }
    
    }
    catch(e)
    {
      status.textContent = "Erro ao tentar se comunicar com o servidor.";
      attempts++;
      if(attempts >= 50)
      {
        camOff();
        status.textContent = "Número máximo de tentativas atingido.";
        break;
      }

    }

  }

}




async function camOn()
{
  try
  {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, playsInline: true});
    video.srcObject = stream;
  }
  catch (err)
  {
    status.textContent = "Não foi possível acessar a câmera " + err;
  }
}

async function camOff()
{
  if(stream)
  {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }
  video.srcObject = null;
}