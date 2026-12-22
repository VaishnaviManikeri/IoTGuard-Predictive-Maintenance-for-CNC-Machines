import os
os.environ.update(TF_NUM_INTEROP_THREADS='1',TF_NUM_INTRAOP_THREADS='2')
from pipeline import *
import joblib,tensorflow as tf
from fastapi import FastAPI
from pydantic import BaseModel,Field,FiniteFloat,AwareDatetime
from itertools import product
app=FastAPI()
model=tf.keras.models.load_model('guard.h5',compile=False)
prep=joblib.load('prep.joblib')
class Reading(BaseModel):
    timestamp:AwareDatetime
    temperature:FiniteFloat
    vibration:FiniteFloat
    pressure:FiniteFloat
class Device(BaseModel):
    device_id:int
    readings:list[Reading]=Field(min_length=1,max_length=10000)

def explain(x):
    # Exact grouped SHAP with a single zero (training mean) background
    masks=np.array(list(product([0,1],repeat=3)),dtype='f')
    values=model((x[:,None]*masks[:,None,:]).reshape(-1,24,3)).numpy().reshape(-1,8)
    weights=np.array([1/3,1/6,1/3])
    phi=[]
    for j in range(3):
        off=masks[:,j]==0
        phi.append((values[:,~off]-values[:,off])@weights[masks[off].sum(1).astype(int)])
    return values[:,0],values[:,-1],np.array(phi).T

@app.post('/predict')
def predict(batch:list[Device]):
    out=[]
    valid=[]
    for item in batch:
        df=pd.DataFrame([r.model_dump() for r in item.readings])
        row={'device_id':item.device_id,'timestamp':df.timestamp.max().isoformat()}
        out.append(row)
        if df.timestamp.max()-df.timestamp.min()>pd.Timedelta(days=3):
            row['issue']='Send only recent history'
            continue
        f=hourly(df).tail(24)
        if len(f)<24 or f.vibration.count()<20:
            row['issue']='Insufficient history'
            continue
        raw=fill(f,prep)
        row['trend']=[dict(time=t.isoformat(),imputed=bool(missing),**dict(zip(features,v.round(2).tolist()))) for t,v,missing in zip(f.index,raw,f.vibration.isna())]
        valid.append(row)
    if valid:
        x=np.array([prep[1].transform(pd.DataFrame(r['trend'])[features].values) for r in valid],dtype='f')
        baseline,risk,phi=explain(x)
        samples=model(np.repeat(x,50,axis=0),training=True).numpy().reshape(-1,50)
        for i,r in enumerate(valid):
            r.update(risk=float(risk[i]),probs=[float(risk[i])],interval=np.quantile(samples[i],[.025,.975]).tolist(),baseline=float(baseline[i]),shap=dict(zip(features,phi[i].tolist())),top=features[phi[i].argmax()] if phi[i].max()>0 else None)
    return out
