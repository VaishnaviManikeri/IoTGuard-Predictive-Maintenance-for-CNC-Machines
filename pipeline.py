import numpy as np
import pandas as pd
from sklearn.impute import KNNImputer
from sklearn.preprocessing import StandardScaler

features=['vibration','temperature','pressure']
def hourly(df):
    df=df.set_index(pd.to_datetime(df.timestamp,utc=True,format='mixed')).sort_index()
    x=df[features].resample('h').mean()
    x['fail']=df.status.eq('fail').resample('h').max() if 'status' in df else np.nan
    return x

def fit(frames):
    x=pd.concat(frames)[features].dropna()
    return KNNImputer().fit(x.sample(min(len(x),2000),random_state=42)),StandardScaler().fit(x.values)

def fill(frame,prep):
    x=frame[features].ffill(limit=3)
    return prep[0].transform(x)

def windows(frame,prep):
    x=prep[1].transform(fill(frame,prep))
    y=frame.fail.to_numpy(float)
    pairs=[(x[i-24:i],np.nanmax(y[i:i+24])) for i in range(24,len(x)-23) if np.isfinite(y[i:i+24]).sum()>=22]
    return pairs
