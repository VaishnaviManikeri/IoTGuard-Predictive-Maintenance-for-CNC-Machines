import os
os.environ.update(TF_NUM_INTEROP_THREADS='1',TF_NUM_INTRAOP_THREADS='2')
import tensorflow as tf
from tensorflow import keras as k
import joblib,json,time
from pipeline import *
from sklearn.metrics import average_precision_score,precision_score,recall_score
k.utils.set_random_seed(42)
frames=[hourly(g) for _,g in pd.read_csv('iot_sensors_stream.csv').groupby('device_id')]
prep=fit(frames[:40])
joblib.dump(prep,'prep.joblib')
def dataset(fs):
    x,y=zip(*(pair for f in fs for pair in windows(f,prep)))
    return np.array(x,'f'),np.array(y,'f')
x,y=dataset(frames[:40])
a,b=dataset(frames[40:])
m=k.Sequential([k.Input((24,3)),k.layers.LSTM(32,return_sequences=True),k.layers.LSTM(16),k.layers.Dropout(.2),k.layers.Dense(1,activation='sigmoid')])
m.compile(k.optimizers.Adam(.004),'binary_crossentropy')
for epoch in range(12):
    for idx in np.array_split(np.random.permutation(len(x)),100):
        loss=m.train_on_batch(x[idx],y[idx])
    print(epoch,loss,flush=True)
    m.save('guard.h5',include_optimizer=False)
p=np.concatenate([m(z).numpy().ravel() for z in np.array_split(a,20)])
times=[]
for _ in range(11):
    start=time.perf_counter()
    m(a[:1]).numpy()
    times.append(1000*(time.perf_counter()-start))
stats=dict(train=len(y),test=len(b),mae=float(abs(p-b).mean()),positive_mae=float(abs(p[b==1]-1).mean()),rmse=float(np.sqrt(((p-b)**2).mean())),precision=precision_score(b,p>=.8),recall=recall_score(b,p>=.8),AP=average_precision_score(b,p),median_ms=np.median(times[1:]))
print(stats)
json.dump(stats,open('metrics.json','w'),indent=2)
