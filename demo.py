import pandas as pd
import json,requests,sys,time
df=pd.read_csv('iot_sensors_stream.csv')
df.timestamp=pd.to_datetime(df.timestamp,utc=True)
end=pd.Timestamp('2024-01-07T00:00Z')
data=df[(df.timestamp>=end-pd.Timedelta(hours=24))&(df.timestamp<end)].copy()
data.timestamp=(data.timestamp+(pd.Timestamp.now(tz='UTC').floor('h')-end)).map(lambda t:t.isoformat())
if '--seed' in sys.argv or '--stream' in sys.argv:
    stream='--stream' in sys.argv
    rows=data.sort_values('timestamp').to_dict('records')
    size=100 if stream else 4000
    for i in range(0,len(rows),size):
        start=time.monotonic()
        r=requests.post('http://localhost:3000/api/sensors/ingest',json=rows[i:i+size], timeout=120)
        r.raise_for_status()
        if stream: time.sleep(max(0,6-time.monotonic()+start))
else:
    from service import Device, predict
    result=predict([Device(device_id=d,readings=g.to_dict('records')) for d,g in data.groupby('device_id')])
    result.sort(key=lambda r:-r.get('risk',0))
    json.dump(result,open('snapshot.json','w'))
    import matplotlib.pyplot as plt
    pd.DataFrame([r['shap'] for r in result[:5]],index=[r['device_id'] for r in result[:5]]).plot.barh()
    plt.xlabel('SHAP contribution to 24 h risk')
    plt.ylabel('Device')
    plt.tight_layout()
    plt.savefig('shap.png')
