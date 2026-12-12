using System.ComponentModel.DataAnnotations;
using System.Text;
using System.Text.Json;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "MockForge API", Version = "v1",
        Description = "Dados fictícios em português. Consulte /api/schemas para escolher campos. " +
            "Use uma semente fixa para repetir o resultado. Preços em BRL."
    });
    c.IncludeXmlComments(Path.Combine(AppContext.BaseDirectory, "MockForge.xml"));
});
var app = builder.Build();
var catalog = JsonSerializer.Deserialize<Catalog>(
    File.ReadAllText(Path.Combine(app.Environment.WebRootPath, "catalog.json")), JsonSerializerOptions.Web)!;
app.UseSwagger();
app.UseSwaggerUI();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapGet("/health", () => Results.Ok(new { status = "ready" })).ExcludeFromDescription();
app.MapGet("/api/schemas", () => catalog.Schemas)
    .WithSummary("Modelos disponíveis e campos permitidos").WithTags("MockForge");
app.MapGet("/api/generate", (
    string type = "users", [Range(1, 1000)] int count = 10,
    [Range(0, 2147483647)] int? seed = null, string? fields = null, string format = "json") =>
{
    if (!catalog.Schemas.TryGetValue(type, out var allowed))
        return Results.BadRequest(new { error = "Use users, companies, products ou orders." });
    if (count is < 1 or > 1000 || seed < 0 || format is not ("json" or "csv"))
        return Results.BadRequest(new { error = "Confira a quantidade, a semente e o formato." });
    var keys = fields?.Split(',', StringSplitOptions.TrimEntries) ?? allowed;
    if (keys.Length > allowed.Length || keys.Distinct().Count() != keys.Length ||
        keys.Any(k => !allowed.Contains(k)))
        return Results.BadRequest(new { error = "Escolha campos válidos sem repetições." });
    var value = seed ?? Random.Shared.Next();
    var rows = new Generator(catalog, value).Generate(type, count, keys);
    return format == "csv"
        ? Results.File(Encoding.UTF8.GetBytes(Generator.Csv(rows, keys)), "text/csv; charset=utf-8", type + ".csv")
        : Results.Ok(rows);
}).WithTags("MockForge").WithSummary("Gerar registros em JSON ou CSV")
    .WithDescription("type: users, companies, products ou orders. count: 1 a 1000. seed: inteiro entre 0 e 2147483647. fields: lista separada por vírgulas, por exemplo id,name,email. format: json ou csv.")
    .Produces<List<Dictionary<string, object>>>()
    .Produces(200, contentType: "text/csv").Produces(400);
app.Run();
