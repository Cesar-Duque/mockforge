// Mirror the integer operations in Generator.cs so browser and API fixtures agree.
export function generate(c, type, count, seed, fields) {
  let state = seed;
  function next(n) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state * n) / 4294967296);
  }
  const pick = (items) => items[next(items.length)];
  const name = () => pick(c.first) + " " + pick(c.last);
  return Array.from({ length: count }, (_, i) => {
    const id = i + 1,
      number = String(id).padStart(5, "0");
    let row;
    switch (type) {
      case "users":
        row = {
          id,
          name: name(),
          email: "user" + id + "@example.com",
          city: pick(c.city),
          role: pick(c.role),
          active: next(4) !== 0,
        };
        break;
      case "companies":
        row = {
          id,
          company: pick(c.brand) + " " + pick(c.suffix),
          industry: pick(c.industry),
          city: pick(c.city),
          employees: 1 + next(2500),
          website: "https://company" + id + ".example.com",
        };
        break;
      case "products": {
        const [product, category] = pick(c.products);
        row = {
          id,
          sku: "SKU-" + number,
          product,
          category,
          price: (1000 + next(300000)) / 100,
          stock: next(500),
        };
        break;
      }
      case "orders":
        row = {
          id,
          order: "PED-" + number,
          customer: name(),
          date: new Date(Date.UTC(2025, 0, 1 + next(365)))
            .toISOString()
            .slice(0, 10),
          total: (500 + next(150000)) / 100,
          status: pick(c.status),
        };
        break;
      default:
        throw Error("Modelo inválido");
    }
    return Object.fromEntries(fields.map((key) => [key, row[key]]));
  });
}
export function csv(rows) {
  const keys = Object.keys(rows[0]);
  const escape = (v) =>
    typeof v === "string" ? '"' + v.replaceAll('"', '""') + '"' : String(v);
  return [
    keys.join(","),
    ...rows.map((r) => keys.map((k) => escape(r[k])).join(",")),
  ].join("\r\n");
}
