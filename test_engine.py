import pytest
from engine import database,report,insert

@pytest.fixture
def db(tmp_path):
    return database(tmp_path/'test.db')

def test_totals(db):
    rows=report(db)['rows']
    assert rows[3]['cost']==180000
    assert sum(r['profit'] for r in rows)==161000
    assert sum(r['amount'] if not r['market'] else -r['cost'] for r in rows)==280000

def test_rollback(db):
    before=report(db)
    with pytest.raises(ValueError):
        insert(db,('2026-12-02','А','WB',2,100,0,0,0,'x'))
    assert report(db)==before

def test_replay(db):
    row=('2026-12-02','А','',1,70000,0,0,0,'x')
    insert(db,row)
    insert(db,row)
    rows=report(db)['rows']
    assert len(rows)==7 and rows[4]['cost']==150000

def test_same_day_fifo(db):
    insert(db,('2026-12-03','А','',1,99900,0,0,0,'new'))
    insert(db,('2026-12-08','А','WB',2,130000,0,0,0,'sale'))
    assert report(db)['rows'][-1]['cost']==199900

def test_loss(db):
    insert(db,('2026-12-08','Б','WB',1,50000,1000,500,1,'loss'))
    assert report(db)['rows'][-1]['profit']==-11501

def test_market_totals(db):
    rows=report(db)['rows']
    assert sum(x['profit'] for x in rows if x['market']=='WB')==20000
    assert sum(x['profit'] for x in rows if x['market']=='Ozon')==141000
    assert sum(x['expenses'] for x in rows)==129000

def test_future_lot_not_available(db):
    insert(db,('2026-12-10','Б','',5,100,0,0,0,'lot'))
    with pytest.raises(ValueError):
        insert(db,('2026-12-09','Б','WB',4,100,0,0,0,'early'))
