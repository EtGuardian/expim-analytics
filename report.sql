WITH costs AS (
 SELECT a.sale, SUM(a.units*b.price) AS cost, SUM(a.units) AS assigned
 FROM allocations a JOIN operations b ON b.id=a.lot GROUP BY a.sale
)
SELECT o.id,day,product,market,qty,price,fee,delivery,ads,
 COALESCE(cost,0) AS cost, COALESCE(assigned,0) AS assigned,
 qty*price AS amount,fee+delivery+ads AS expenses,
 CASE WHEN market<>'' THEN qty*price-cost-fee-delivery-ads ELSE 0 END AS profit
FROM operations o LEFT JOIN costs ON sale=o.id ORDER BY day,o.id;
