import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  ChartNoAxesCombined,
  Boxes,
  List,
  Plus,
  ShieldCheck,
  ChevronRight,
  X,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { PieChart, Pie, Cell } from "recharts";
import "./style.css";

type Row = {
  day: string;
  id: number;
  market: string;
  product: string;
  qty: number;
  price: number;
  fee: number;
  delivery: number;
  ads: number;
  cost: number;
  assigned: number;
  amount: number;
  expenses: number;
  profit: number;
};
type Data = {
  rows: Row[];
  links: { sale: number; lot: number; units: number }[];
};
const rub = (x: number) =>
  (x / 100).toLocaleString("ru", { maximumFractionDigits: 2 }) + " ₽";
const pct = (x: number) =>
  x.toLocaleString("ru", { maximumFractionDigits: 2 }) + "%";
const date = (s: string) => s.split("-").reverse().join(".");
const sum = (a: Row[], f: (x: Row) => number) =>
  a.reduce((n, x) => n + f(x), 0);
const colors = ["#91aed1", "#b7a3df", "#efbd74", "#e89783", "#56b69b"];
function App() {
  const [data, set] = useState<Data>({ rows: [], links: [] }),
    [tab, T] = useState(0),
    [from, F] = useState(""),
    [to, E] = useState(""),
    [market, M] = useState(""),
    [id, I] = useState(4),
    [price, P] = useState<number | null>(null);
  const [open, O] = useState(false),
    [sale, S] = useState(true),
    [error, fail] = useState(""),
    [busy, B] = useState(false);
  const token = React.useMemo(() => crypto.randomUUID(), [open, sale]);
  useEffect(() => {
    fetch("/api/report")
      .then((r) => r.json())
      .then(set)
      .catch(() => fail("Не удалось загрузить отчёт"));
  }, []);
  const all = data.rows,
    by = (id: number) => all.find((x) => x.id === id)!;
  const history = all.filter((x) => !to || x.day <= to);
  const rows = history.filter(
    (x) => x.day >= from && (!market || !x.market || market === x.market),
  );
  const sales = rows.filter((x) => x.market),
    lots = history.filter((x) => !x.market);
  const left = (x: Row) =>
    x.qty -
    data.links
      .filter((a) => a.lot === x.id && history.includes(by(a.sale)))
      .reduce((n, a) => n + a.units, 0);
  const stock = sum(lots, (x) => left(x) * x.price),
    rev = sum(sales, (x) => x.amount),
    profit = sum(sales, (x) => x.profit);
  const ok =
    history.every((x) => (x.market ? x.assigned === x.qty : left(x) >= 0)) &&
    stock === sum(history, (x) => (x.market ? -x.cost : x.amount));
  const parts = [
    sum(sales, (x) => x.cost),
    sum(sales, (x) => x.fee),
    sum(sales, (x) => x.delivery),
    sum(sales, (x) => x.ads),
    profit,
  ];
  const selected = sales.find((x) => x.id === id) || sales[0];
  const leader = ["А", "Б"]
    .map((k) => ({
      k,
      g: sum(
        sales.filter((x) => x.product === k),
        (x) => x.profit,
      ),
    }))
    .sort((a, b) => b.g - a.g)[0];
  const next =
    selected && lots.find((x) => x.product === selected.product && left(x) > 0);
  const p = price ?? selected?.price;
  const forecast = (v: number) =>
    v * (1 - selected.fee / selected.amount) -
    (selected.delivery + selected.ads) / selected.qty -
    (next?.price || 0);
  const [group, G] = useState(false),
    [panel, D] = useState(false),
    [key, K] = useState("");
  const summary = (group ? ["Ozon", "WB"] : ["А", "Б"])
    .map((k) => {
      const a = sales.filter((x) => (group ? x.market : x.product) === k);
      return {
        k,
        a,
        v: sum(a, (x) => x.amount),
        g: sum(a, (x) => x.profit),
        cost: sum(a, (x) => x.expenses),
      };
    })
    .filter((x) => x.v)
    .sort((a, b) => b.g - a.g);
  const show = (x: Row, k = "") => {
    I(x.id);
    P(null);
    K(k);
    D(true);
  };
  const restore = async () => {
    if (
      !confirm(
        "Удалить добавленные операции и восстановить шесть исходных записей? Копия изменений останется в базе.",
      )
    )
      return;
    try {
      const r = await fetch("/api/reset", {
        method: "POST",
        headers: { "X-Expim": "local" },
      });
      if (!r.ok) throw Error();
      set(await r.json());
      reset();
      M("");
      F("");
      E("");
      T(0);
      fail("");
    } catch {
      fail("Не удалось восстановить данные. Проверьте подключение к серверу.");
    }
  };
  const reset = () => {
    P(null);
    I(-1);
  };
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const body: any = Object.fromEntries(new FormData(e.currentTarget));
    for (const k of ["price", "fee", "ads", "delivery"])
      body[k] = Math.round(Number(body[k] || 0) * 100);
    body.qty = Number(body.qty);
    body.market ||= "";
    B(true);
    fail("");
    try {
      const res = await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Expim": "local" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok)
        throw Error(
          typeof d.detail === "string"
            ? d.detail
            : "Проверьте дату, сумму и количество",
        );
      set(d);
      O(false);
      F("");
      E("");
      M("");
      reset();
      T(2);
    } catch (e) {
      fail(String((e as Error).message));
    } finally {
      B(false);
    }
  }
  const line = (label: string, v: number, i?: number) => (
    <div className="flex justify-between gap-2 py-1.5" key={label}>
      <span>
        {i != null && <i style={{ background: colors[i] }} />}
        {label}
      </span>
      <b>{rub(v)}</b>
    </div>
  );
  return (
    <main>
      <header>
        <strong>
          <Layers /> EXPIM
        </strong>
        <nav>
          {["Обзор", "Остатки", "Операции"].map((t, i) => {
            const Icon = [ChartNoAxesCombined, Boxes, List][i];
            return (
              <button key={t} aria-pressed={tab === i} onClick={() => T(i)}>
                <Icon />
                {t}
              </button>
            );
          })}
        </nav>
        <button
          className="primary"
          onClick={() => {
            fail("");
            O(true);
          }}
        >
          <Plus />
          Добавить
        </button>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3 my-6">
        <h1>{["Финансовый обзор", "Склад · FIFO", "Журнал операций"][tab]}</h1>
        <div className="flex flex-wrap gap-2 items-center">
          {tab !== 1 && (
            <>
              <select
                aria-label="Площадка продаж"
                value={market}
                onChange={(e) => {
                  M(e.target.value);
                  reset();
                }}
              >
                <option value="">Все площадки</option>
                <option>Ozon</option>
                <option>WB</option>
              </select>
              с{" "}
              <input
                type="date"
                aria-label="С"
                value={from}
                onChange={(e) => {
                  F(e.target.value);
                  reset();
                }}
              />
            </>
          )}
          по{" "}
          <input
            aria-label="По"
            type="date"
            value={to}
            onChange={(e) => {
              E(e.target.value);
              reset();
            }}
          />
          <button
            onClick={() => {
              F("");
              E("");
              M("");
              reset();
            }}
          >
            Всё время
          </button>
        </div>
      </div>
      {error && !open && <aside>{error}</aside>}
      {from && to && from > to && tab !== 1 ? (
        <aside>Начало периода позже окончания</aside>
      ) : (
        <>
          {tab === 0 && (
            <div className="metrics">
              {[
                "Прибыль",
                "Маржинальность",
                "Выручка",
                "В запасах · все площадки",
              ].map((l, i) => (
                <section key={l}>
                  <details>
                    <summary>{l} ⓘ</summary>
                    <small>
                      {
                        [
                          "Выручка за вычетом себестоимости, комиссии, логистики и рекламы.",
                          "Доля прибыли в выручке. Например, 20% означает 20 ₽ на каждые 100 ₽ продаж.",
                          "Цена продажи × количество до вычета расходов.",
                          "Закупочная стоимость непроданных единиц на конец периода. Склад общий.",
                        ][i]
                      }
                    </small>
                  </details>
                  <h2>
                    {
                      [
                        rub(profit),
                        rev ? pct((profit / rev) * 100) : "—",
                        rub(rev),
                        rub(stock),
                      ][i]
                    }
                  </h2>
                </section>
              ))}
            </div>
          )}
          {tab === 0 && (
            <>
              {!!sales.length && (
                <div className="mb-4 px-2">
                  {leader.g > 0 && (
                    <>
                      Наибольшая прибыль у товара{" "}
                      <b>
                        {leader.k} · {rub(leader.g)}
                      </b>
                      .{" "}
                    </>
                  )}
                  Расходы площадок составили{" "}
                  <b>{pct((sum(sales, (x) => x.expenses) / rev) * 100)}</b>{" "}
                  выручки.{" "}
                  {selected &&
                    next &&
                    selected.cost / selected.qty > 0 &&
                    forecast(selected.price) <
                      selected.profit / selected.qty && (
                      <button
                        className="inline text-left text-amber-800"
                        onClick={() => show(selected)}
                      >
                        Товар {selected.product} · {selected.market} — следующая
                        единица при той же цене даст{" "}
                        {pct((forecast(selected.price) / selected.price) * 100)}{" "}
                        маржи вместо{" "}
                        {pct((selected.profit / selected.amount) * 100)} →
                      </button>
                    )}
                </div>
              )}
              <div className="pair">
                <section>
                  <h3>От выручки к прибыли</h3>
                  <div className="flex items-center flex-wrap gap-5">
                    <div className="relative mx-auto">
                      <PieChart width={174} height={174}>
                        <Pie
                          data={parts.map((value) => ({
                            value: Math.max(value, 0),
                          }))}
                          dataKey="value"
                          innerRadius={63}
                          outerRadius={84}
                          isAnimationActive={false}
                        >
                          {colors.map((c) => (
                            <Cell key={c} fill={c} />
                          ))}
                        </Pie>
                      </PieChart>
                      <div className="center">
                        {profit < 0 ? "Затраты" : "Выручка"}
                        <b>{rub(rev - Math.min(profit, 0))}</b>
                      </div>
                    </div>
                    <div className="grow">
                      {[
                        "Себестоимость",
                        "Комиссии",
                        "Логистика",
                        "Реклама",
                        "Прибыль",
                      ].map((l, i) => line(l, parts[i], i))}
                    </div>
                  </div>
                  <hr />
                  {line(
                    "Расходы без закупки",
                    sum(sales, (x) => x.expenses),
                  )}
                </section>
                <section>
                  <h3>Сравнение прибыли</h3>
                  <div className="flex gap-1 mb-3">
                    <button aria-pressed={!group} onClick={() => G(false)}>
                      Товары
                    </button>
                    <button aria-pressed={group} onClick={() => G(true)}>
                      Площадки
                    </button>
                  </div>
                  {!summary.length && "Нет продаж за период"}
                  {summary.map(({ k, g, v, a, cost }) => (
                    <button
                      className="row"
                      key={k}
                      onClick={() => show(a[0], k)}
                    >
                      <div className="flex justify-between">
                        <b>{group ? k : "Товар " + k}</b>
                        <b>
                          {rub(g)} · {pct((g / v) * 100)} <ChevronRight />
                        </b>
                      </div>
                      <div className="track">
                        <div
                          style={{
                            width:
                              (100 * Math.abs(g)) /
                                Math.max(
                                  1,
                                  ...summary.map((x) => Math.abs(x.g)),
                                ) +
                              "%",
                            background: g < 0 ? "#cc7056" : "#58ad99",
                          }}
                        />
                      </div>
                      <small>
                        Выручка {rub(v)} · Расходы {rub(cost)}
                      </small>
                    </button>
                  ))}
                  <small>Расходы включают комиссию, логистику и рекламу.</small>
                </section>
              </div>
            </>
          )}
          <Dialog.Root open={panel} onOpenChange={D}>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="drawer" aria-describedby={undefined}>
                <Dialog.Close className="float-right" aria-label="Закрыть">
                  <X />
                </Dialog.Close>
                <Dialog.Title>Расчёт прибыли</Dialog.Title>
                {key && (
                  <label>
                    Продажа
                    <select
                      className="block w-full my-3"
                      value={selected?.id}
                      onChange={(e) => {
                        I(+e.target.value);
                        P(null);
                      }}
                    >
                      {summary
                        .find((x) => x.k === key)
                        ?.a.map((x) => (
                          <option value={x.id} key={x.id}>
                            №{x.id} · {date(x.day)} · {x.product} · {x.market} ·{" "}
                            {rub(x.profit)}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {selected && (
                  <div className="breakdown">
                    <section>
                      <h3>
                        Товар {selected.product} · {selected.market} ·{" "}
                        {date(selected.day)}
                      </h3>
                      {line(
                        "Выручка · " + selected.qty + " шт.",
                        selected.amount,
                      )}
                      {line("Себестоимость FIFO", -selected.cost)}
                      <small>
                        Сначала списываются самые ранние поступления.
                      </small>
                      <div className="lots">
                        {data.links
                          .filter((a) => a.sale === selected.id)
                          .map((a, i) => (
                            <div
                              key={a.lot}
                              style={{
                                flex: a.units,
                                background: colors[i % 5],
                              }}
                              title={date(by(a.lot).day)}
                            />
                          ))}
                      </div>
                      {data.links
                        .filter((a) => a.sale === selected.id)
                        .map((a) => (
                          <small key={a.lot}>
                            <i
                              style={{
                                background:
                                  colors[
                                    data.links
                                      .filter((b) => b.sale === selected.id)
                                      .indexOf(a) % 5
                                  ],
                              }}
                            />
                            {date(by(a.lot).day)}　{a.units} ×{" "}
                            {rub(by(a.lot).price)}
                            <br />
                          </small>
                        ))}
                      {line("Комиссия", -selected.fee)}
                      {line("Доставка", -selected.delivery)}
                      {line("Реклама", -selected.ads)}
                      <hr />
                      {line("Прибыль", selected.profit)}
                    </section>
                    <section>
                      <h3>Сценарий · следующая единица</h3>
                      {next ? (
                        <>
                          <label>
                            Цена продажи　<b>{rub(p)}</b>
                            <input
                              type="range"
                              min={Math.max(1, Math.floor(selected.price / 2))}
                              max={selected.price * 2}
                              step="1"
                              value={p}
                              onChange={(e) => P(+e.target.value)}
                            />
                          </label>
                          <div className="result" aria-live="polite">
                            {line("Прибыль", forecast(p))}
                            <div className="flex justify-between">
                              Маржа <b>{pct((forecast(p) / p) * 100)}</b>
                            </div>
                          </div>
                          <small>
                            Партия от {date(next.day)} · {rub(next.price)} за
                            шт. Комиссия{" "}
                            {pct((selected.fee / selected.amount) * 100)},
                            доставка и реклама{" "}
                            {rub(
                              (selected.delivery + selected.ads) / selected.qty,
                            )}{" "}
                            за шт. Сценарий не меняет отчёт.
                          </small>
                        </>
                      ) : (
                        "На конец периода товар закончился."
                      )}
                    </section>
                  </div>
                )}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          {tab === 1 && (
            <section>
              <h3>Общий склад · {rub(stock)}</h3>
              {lots.map((x) => (
                <div key={x.id} className="entry">
                  <b>Товар {x.product}</b>
                  <span>
                    {date(x.day)} · {rub(x.price)}/шт.
                  </span>
                  <span>
                    Осталось {left(x)} из {x.qty}
                    <div className="track">
                      <div style={{ width: (left(x) / x.qty) * 100 + "%" }} />
                    </div>
                  </span>
                  <b>{rub(left(x) * x.price)}</b>
                </div>
              ))}
            </section>
          )}
          {tab === 2 && (
            <section>
              <h3>Все поступления и выбранные продажи</h3>
              {rows
                .slice()
                .reverse()
                .map((x) => (
                  <button
                    key={x.id}
                    className="entry"
                    disabled={!x.market}
                    onClick={() => {
                      show(x);
                    }}
                  >
                    <b>{date(x.day)}</b>
                    <span>
                      {x.market || "Поступление"} · Товар {x.product}
                    </span>
                    <span>
                      {x.qty} × {rub(x.price)}
                    </span>
                    <b>
                      {rub(x.amount)} {x.market && <ChevronRight />}
                    </b>
                  </button>
                ))}
            </section>
          )}
          {!!all.length && (
            <footer>
              <ShieldCheck />{" "}
              {ok
                ? "Баланс запасов и распределение FIFO проверены"
                : "Ошибка баланса FIFO"}{" "}
              · {to || "вся история"}
              <button className="ml-auto" onClick={restore}>
                Восстановить тестовые данные
              </button>
            </footer>
          )}
        </>
      )}
      <Dialog.Root open={open} onOpenChange={O}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content aria-describedby={undefined} className="modal">
            <Dialog.Close className="float-right" aria-label="Закрыть">
              <X />
            </Dialog.Close>
            <Dialog.Title>Новая операция</Dialog.Title>
            <div className="flex my-4">
              {["Поступление", "Продажа"].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={sale === !!i}
                  onClick={() => S(!!i)}
                >
                  {t}
                </button>
              ))}
            </div>
            <form onSubmit={save} key={String(sale)}>
              <input type="hidden" name="token" defaultValue={token} />
              <label>
                Дата
                <input
                  required
                  type="date"
                  name="day"
                  defaultValue={all.at(-1)?.day}
                />
              </label>
              <label>
                Товар
                <select name="product">
                  <option>А</option>
                  <option>Б</option>
                </select>
              </label>
              {sale && (
                <label>
                  Площадка
                  <select name="market">
                    <option>Ozon</option>
                    <option>WB</option>
                  </select>
                </label>
              )}
              {Object.entries({
                qty: "Количество",
                price: "Цена за шт., ₽",
                ...(sale
                  ? {
                      fee: "Комиссия, ₽",
                      delivery: "Логистика, ₽",
                      ads: "Реклама, ₽",
                    }
                  : {}),
              }).map(([k, l]) => (
                <label key={k}>
                  {l}
                  <input
                    type="number"
                    required
                    name={k}
                    min={k === "qty" ? 1 : k === "price" ? 0.01 : 0}
                    step={k === "qty" ? 1 : 0.01}
                    defaultValue={
                      k === "qty" ? 1 : k === "price" ? undefined : 0
                    }
                  />
                </label>
              ))}
              {error && <aside role="alert">{error}</aside>}
              <button disabled={busy} className="primary mt-4">
                Сохранить
              </button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
