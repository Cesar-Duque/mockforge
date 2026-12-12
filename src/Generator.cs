using System.Globalization;

internal record Catalog(Dictionary<string, string[]> Schemas, string[] First, string[] Last,
    string[] City, string[] Role, string[] Brand, string[] Suffix, string[] Industry,
    string[][] Products, string[] Status);

internal sealed class Generator(Catalog c, int seed)
{
    // Keep these 32-bit operations and field order in sync with generator.mjs.
    private uint state = (uint)seed;

    private int Next(int limit)
    {
        state = unchecked(state * 1664525u + 1013904223u);
        return (int)(((ulong)state * (uint)limit) >> 32);
    }

    private T Pick<T>(T[] values) => values[Next(values.Length)];
    private string Name() => Pick(c.First) + " " + Pick(c.Last);

    public List<Dictionary<string,object>> Generate(string type, int count, string[] keys)
    {
        var rows = new List<Dictionary<string,object>>(count);
        for (var id = 1; id <= count; id++)
        {
            var row = new Dictionary<string,object> { ["id"] = id };
            switch (type)
            {
                case "users":
                    row["name"] = Name();
                    row["email"] = $"user{id}@example.com";
                    row["city"] = Pick(c.City);
                    row["role"] = Pick(c.Role);
                    row["active"] = Next(4) != 0;
                    break;
                case "companies":
                    row["company"] = Pick(c.Brand) + " " + Pick(c.Suffix);
                    row["industry"] = Pick(c.Industry);
                    row["city"] = Pick(c.City);
                    row["employees"] = 1 + Next(2500);
                    row["website"] = $"https://company{id}.example.com";
                    break;
                case "products":
                    var product = Pick(c.Products);
                    row["sku"] = $"SKU-{id:D5}";
                    row["product"] = product[0];
                    row["category"] = product[1];
                    row["price"] = (1000 + Next(300000)) / 100m;
                    row["stock"] = Next(500);
                    break;
                case "orders":
                    row["order"] = $"PED-{id:D5}";
                    row["customer"] = Name();
                    row["date"] = new DateOnly(2025,1,1).AddDays(Next(365)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                    row["total"] = (500 + Next(150000)) / 100m;
                    row["status"] = Pick(c.Status);
                    break;
                default: throw new ArgumentOutOfRangeException(nameof(type));
            }
            rows.Add(keys.ToDictionary(key => key, key => row[key]));
        }
        return rows;
    }

    public static string Csv(List<Dictionary<string,object>> rows, string[] keys)
    {
        static string Escape(object v) => v switch
        {
            string s => "\"" + s.Replace("\"", "\"\"") + "\"",
            bool b => b ? "true" : "false",
            _ => Convert.ToString(v, CultureInfo.InvariantCulture)!
        };
        return string.Join(",", keys) + "\r\n" +
            string.Join("\r\n", rows.Select(row => string.Join(",", keys.Select(k => Escape(row[k])))));
    }
}
