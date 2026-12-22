import random,sys
import numpy as np
import pandas as pd
from datetime import datetime,timedelta

random.seed(42)
np.random.seed(42)
original='--original' in sys.argv
rows=[]
for d in range(1,51):
    events=[random.randint(65,280),random.randint(380,680)] if not original else []
    for i in range(2000):
        h=i*720/2000
        ts=datetime(2024,1,1)+timedelta(minutes=i*2000/43200 if original else h*60)
        v=10+5*np.sin(2*np.pi*(i/1440 if original else h/24))
        t=40+np.random.normal(0,2)
        p=100+np.random.normal(0,5)
        delta=min([e-h for e in events if e-h>-36],default=999)
        fail=random.random()<.1 if original else delta<=0
        if fail:
            v+=np.random.exponential(10)
            t+=np.random.exponential(5)
            p-=np.random.exponential(3)
            status='fail'
        else:
            v+=np.random.normal(0,2)
            t+=np.random.normal()
            p+=np.random.normal(0,2)
            status='normal' if random.random()<.9 else 'degraded'
            if delta<=48:
                a=np.exp(-delta/24)
                v+=14*a
                t+=15*a
                p-=18*a
                status='degraded'
        if random.random()>=.05:
            rows.append([d,ts.isoformat(),round(v,2),round(t,2),round(p,2),status])
df=pd.DataFrame(rows,columns='device_id timestamp vibration temperature pressure status'.split())
print(len(df),df.status.value_counts())
df.to_csv('original.csv' if original else 'iot_sensors_stream.csv',index=False)
