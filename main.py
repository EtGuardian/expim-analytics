from datetime import date
from uuid import UUID
from typing import Literal, Annotated
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ConfigDict
from starlette.middleware.trustedhost import TrustedHostMiddleware
from engine import database, report, insert, ROOT
import os

app = FastAPI()
app.add_middleware(TrustedHostMiddleware, allowed_hosts=['localhost','127.0.0.1','testserver'])
db = database(os.getenv('EXPIM_DB',ROOT/'expim.db'))
Money = Annotated[int, Field(strict=True, ge=0, le=1000000000)]

class Operation(BaseModel):
    model_config = ConfigDict(extra='forbid')
    day: date
    product: Literal['А','Б']
    market: Literal['','Ozon','WB']
    qty: int = Field(strict=True,gt=0,le=10000)
    price: Money
    fee: Money
    delivery: Money
    ads: Money
    token: UUID

@app.get('/api/report')
def read():
    return report(db)

def check(request: Request):
    if request.headers.get('origin',str(request.base_url).rstrip('/')) != str(request.base_url).rstrip('/') or request.headers.get('x-expim')!='local':
        raise HTTPException(403,'Запрос отклонён')

@app.post('/api/reset')
def reset(request: Request):
    check(request)
    from engine import rebuild
    with db.begin() as c:
        run = c.exec_driver_sql
        run('BEGIN IMMEDIATE')
        run('CREATE TABLE IF NOT EXISTS archive AS SELECT CURRENT_TIMESTAMP AS saved, * FROM operations WHERE 0')
        run('INSERT INTO archive SELECT CURRENT_TIMESTAMP, * FROM operations WHERE token IS NOT NULL')
        run('DELETE FROM allocations')
        run('DELETE FROM operations WHERE token IS NOT NULL')
        rebuild(c)
    return read()

@app.post('/api/operations')
def add(o: Operation,request: Request):
    check(request)
    if not o.price or (not o.market and (o.fee or o.delivery or o.ads)):
        raise HTTPException(422,'Проверьте цену и расходы')
    try:
        insert(db,(o.day.isoformat(),o.product,o.market,o.qty,o.price,o.fee,o.delivery,o.ads,str(o.token)))
    except ValueError as e:
        raise HTTPException(409,str(e))
    return read()

app.mount('/',StaticFiles(directory=ROOT/'dist',html=True,check_dir=False))
