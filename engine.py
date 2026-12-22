from collections import defaultdict, deque
from sqlalchemy import create_engine, event
from pathlib import Path

ROOT = Path(__file__).parent
SQL = (ROOT/'report.sql').read_text(encoding='utf8')

def database(path):
    db = create_engine('sqlite:///' + str(path))
    @event.listens_for(db, 'connect')
    def setup(conn, _):
        conn.execute('pragma foreign_keys=on')
    with db.begin() as c:
        run = c.exec_driver_sql
        run('BEGIN IMMEDIATE')
        run("""CREATE TABLE IF NOT EXISTS operations(
            id INTEGER PRIMARY KEY, day TEXT NOT NULL, product TEXT NOT NULL,
            market TEXT NOT NULL, qty INTEGER CHECK(qty>0), price INTEGER CHECK(price>0),
            fee INTEGER, delivery INTEGER, ads INTEGER, token TEXT UNIQUE)""")
        run("""CREATE TABLE IF NOT EXISTS allocations(
            sale INTEGER REFERENCES operations, lot INTEGER REFERENCES operations,
            units INTEGER CHECK(units>0), PRIMARY KEY(sale,lot))""")
        if not run('SELECT count(*) FROM operations').scalar():
            for day,sku,market,q,p,f,l,a in [
                (1,'А','',1,800,0,0,0),(3,'А','',3,1000,0,0,0),(4,'Б','',5,600,0,0,0),
                (5,'А','Ozon',2,1500,300,100,150),(6,'А','WB',1,1500,150,50,100),
                (7,'Б','Ozon',2,1200,240,120,80)]:
                run('INSERT INTO operations VALUES(NULL,?,?,?,?,?,?,?,?,NULL)',
                    (f'2026-12-{day:02}',sku,market,q,p*100,f*100,l*100,a*100))
            rebuild(c)
    return db

def rebuild(c):
    run = c.exec_driver_sql
    run('DELETE FROM allocations')
    stock = defaultdict(deque)
    for row in run('SELECT * FROM operations ORDER BY day,id').mappings().all():
        queue = stock[row.product]
        left = row.qty
        if not row.market:
            queue.append([row.id,left])
            continue
        while left:
            if not queue:
                raise ValueError(f'Недостаточно товара {row.product} на {row.day}. Не хватает {left} шт.')
            lot,n = queue[0]
            take = min(n,left)
            run('INSERT INTO allocations VALUES(?,?,?)',(row.id,lot,take))
            left -= take
            queue[0][1] -= take
            if not queue[0][1]:
                queue.popleft()

def insert(db, values):
    with db.begin() as c:
        c.exec_driver_sql('BEGIN IMMEDIATE')
        c.exec_driver_sql('INSERT INTO operations VALUES(NULL,?,?,?,?,?,?,?,?,?) ON CONFLICT(token) DO NOTHING',values)
        rebuild(c)

def report(db):
    with db.connect() as c:
        c.exec_driver_sql('BEGIN')
        rows = [dict(r) for r in c.exec_driver_sql(SQL).mappings()]
        links = [dict(r) for r in c.exec_driver_sql('SELECT * FROM allocations ORDER BY sale,lot').mappings()]
        return dict(rows=rows,links=links)
