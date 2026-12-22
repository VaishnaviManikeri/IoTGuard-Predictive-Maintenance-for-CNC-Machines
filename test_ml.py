from service import *
def test_pipeline():
    f=hourly(pd.DataFrame(dict(timestamp=pd.date_range('2024-01-01',periods=50,freq='h'),temperature=40,vibration=10,pressure=99,status=['normal']*24+['fail']*26)))
    f.iloc[2:7,0]=np.nan
    local=fit([f])
    pairs=windows(f,local)
    assert len(pairs)==3 and pairs[0][1]==1 and np.isfinite(pairs[0][0]).all()
def test_predict():
    readings=[Reading(timestamp=t,vibration=15,temperature=45,pressure=90) for t in pd.date_range('2024-01-01',periods=24,freq='h',tz='UTC')]
    a,b,c=predict([Device(device_id=i,readings=r) for i,r in enumerate([readings,readings[:5],readings+[readings[-1].model_copy(update={'timestamp':readings[-1].timestamp+pd.Timedelta(days=4)})]])])
    assert abs(a['baseline']+sum(a['shap'].values())-a['risk'])<1e-6
    assert 0<=a['interval'][0]<=a['interval'][1]<=1
    assert b['issue'] and c['issue']
