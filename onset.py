from service import *
from sklearn.metrics import precision_score,recall_score
frames=[hourly(g) for d,g in pd.read_csv('iot_sensors_stream.csv').groupby('device_id') if d>40]
pairs=[]
for f in frames:
    assert len(windows(f,prep))==673
    pairs.extend(pair for i,pair in enumerate(windows(f,prep),24) if f.fail.iloc[i-1]==0)
x,y=map(np.array,zip(*pairs))
p=np.concatenate([model(z).numpy().ravel() for z in np.array_split(x,20)])
print(len(p),y.sum(),precision_score(y,p>=.8),recall_score(y,p>=.8),abs(p[y==1]-1).mean())
