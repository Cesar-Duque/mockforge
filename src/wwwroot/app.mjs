import { generate, csv } from "./generator.mjs";
const $ = (id) => document.getElementById(id);
const demo = document.querySelector('meta[name="mode"]').content === "demo";
const origin = demo ? "http://127.0.0.1:5190" : location.origin;
let catalog,
  type = "users",
  view = "json",
  result,
  timer,
  request;
const models = [...$("models").children];
if (demo) {
  $("source").textContent = "Geração no navegador";
  $("docs").textContent = "OpenAPI ↗";
  $("docs").href = "./openapi.json";
}
$("note").textContent = demo
  ? "Para usar o cURL, inicie a API local com Docker na porta 5190."
  : "A interface consulta a API local. Abra o Swagger para testar os endpoints.";
function toast(message) {
  clearTimeout(timer);
  $("toast").textContent = message;
  $("toast").hidden = false;
  timer = setTimeout(() => ($("toast").hidden = true), 2600);
}
function element(tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
const selected = () =>
  Array.from($("fields").querySelectorAll(":checked"), (box) => box.value);
function markChanges() {
  if (result)
    $("info").textContent = "Configuração alterada · clique em Gerar dados";
  $("error").textContent = "";
}
function fieldCount() {
  const n = selected().length;
  $("total").textContent = n + " de " + catalog.schemas[type].length;
  $("generate").disabled = !n;
  $("error").textContent = n ? "" : "Selecione ao menos um campo.";
}
function model(name) {
  type = name;
  for (const button of models)
    button.setAttribute("aria-pressed", String(button.dataset.type === type));
  $("fields").replaceChildren(
    ...catalog.schemas[type].map((field) => {
      const label = element("label"),
        input = element("input");
      input.type = "checkbox";
      input.value = field;
      input.checked = true;
      label.append(input, field);
      return label;
    }),
  );
  fieldCount();
}
function jsonLine(line, index) {
  const row = element("div", undefined, "line");
  row.append(element("i", index + 1));
  const body = element("span");
  for (const match of line.matchAll(
    /"(?:\\.|[^"\\])*"|true|false|\d+(?:\.\d+)?|[^"\dtf]+|./g,
  )) {
    const value = match[0];
    let cls = "";
    if (value[0] === '"')
      cls = line[match.index + value.length] === ":" ? "key" : "str";
    else if (/^\d/.test(value)) cls = "num";
    else if (/^(true|false)$/.test(value)) cls = "bool";
    body.append(element("span", value, cls));
  }
  row.append(body);
  return row;
}
function outputText() {
  return view === "json" ? result.json : result.csv;
}
function render() {
  if (!result) return;
  for (const tab of $("tabs").children)
    tab.setAttribute("aria-pressed", String(tab.dataset.view === view));
  const { rows, params } = result;
  const out = $("output");
  const sample = rows.slice(0, 100);
  if (view === "table") {
    const table = element("table"),
      head = table.createTHead().insertRow();
    for (const key of Object.keys(sample[0])) head.append(element("th", key));
    const body = table.createTBody();
    for (const row of sample) {
      const tr = body.insertRow();
      for (const value of Object.values(row))
        tr.insertCell().textContent = value;
    }
    out.replaceChildren(table);
  } else if (view === "json") {
    out.replaceChildren(
      ...JSON.stringify(sample, null, 2).split("\n").map(jsonLine),
    );
  } else out.textContent = csv(sample);
  out.scrollTop = out.scrollLeft = 0;
  $("size").textContent =
    (new Blob([outputText()]).size / 1024).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    }) +
    " KB · " +
    (view === "json" ? "JSON" : "CSV");
  $("info").textContent =
    (rows.length > 100 ? "Prévia de 100 · " : "") +
    rows.length +
    (rows.length === 1 ? " registro" : " registros") +
    " · " +
    result.label;
  $("path").textContent =
    "/api/generate?" + params + "&format=" + (view === "json" ? "json" : "csv");
  for (const id of ["copy", "save", "curl"]) $(id).disabled = false;
}
function randomize() {
  const old = Number($("seed").value);
  let seed;
  do {
    seed = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  } while (seed === old);
  $("seed").value = seed;
}
function updateHint() {
  $("hint").textContent = $("fixed").checked
    ? "A mesma semente repete os dados para a mesma configuração."
    : "Cada clique sorteia uma nova semente. Até 1.000 registros.";
}
async function run({ fresh = false, notify = false } = {}) {
  if (!$("settings").reportValidity() || !selected().length) return;
  if (fresh) randomize();
  request?.abort();
  const current = new AbortController();
  request = current;
  const fields = selected(),
    count = Number($("count").value),
    seed = Number($("seed").value);
  const name = type;
  const label = models.find((b) => b.dataset.type === name).textContent.trim();
  const params = new URLSearchParams({ type: name, count, seed });
  if (fields.length !== catalog.schemas[name].length)
    params.set("fields", fields.join(","));
  $("error").textContent = "";
  try {
    let rows;
    if (demo) rows = generate(catalog, name, count, seed, fields);
    else {
      const response = await fetch("./api/generate?" + params, {
        signal: AbortSignal.any([current.signal, AbortSignal.timeout(12000)]),
      });
      if (!response.ok) throw Error();
      rows = await response.json();
    }
    if (current.signal.aborted) return;
    const json = JSON.stringify(rows, null, 2);
    const unchanged = result?.json === json;
    result = {
      name,
      label,
      rows,
      params,
      json,
      csv: csv(rows),
    };
    render();
    if (notify) {
      const summary =
        count === 1 ? "1 registro gerado." : count + " registros gerados.";
      toast(
        summary +
          ($("fixed").checked
            ? " Semente fixa: " + seed + "."
            : unchanged
              ? " Os campos selecionados retornaram os mesmos valores."
              : ""),
      );
    }
    return true;
  } catch {
    if (!current.signal.aborted)
      $("error").textContent =
        "Não foi possível gerar os dados. Confira a API local.";
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copiado!");
  } catch {
    toast("O navegador bloqueou a cópia. Use a opção de baixar.");
  }
}
for (const id of ["copy", "save", "curl"]) $(id).disabled = true;
$("copy").onclick = () => copy(outputText());
$("curl").onclick = () => copy('curl "' + origin + $("path").textContent + '"');
$("save").onclick = () => {
  const json = view === "json",
    link = element("a");
  link.download = result.name + (json ? ".json" : ".csv");
  link.href = URL.createObjectURL(
    new Blob([outputText()], {
      type: json ? "application/json" : "text/csv;charset=utf-8",
    }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
for (const button of models)
  button.onclick = () => {
    if (catalog) {
      model(button.dataset.type);
      run();
    }
  };
for (const button of $("tabs").children)
  button.onclick = () => {
    view = button.dataset.view;
    render();
  };
$("settings").oninput = (event) => {
  if (event.target === $("seed")) $("fixed").checked = true;
  updateHint();
  if (event.target === $("fixed")) return;
  if (!catalog) return;
  request?.abort();
  markChanges();
  fieldCount();
};
$("settings").onsubmit = async (e) => {
  e.preventDefault();
  const success = await run({ fresh: !$("fixed").checked, notify: true });
  if (success && matchMedia("(max-width:800px)").matches)
    $("output").parentElement.scrollIntoView({ block: "start" });
};
$("shuffle").onclick = () => {
  randomize();
  run({ notify: true });
};
try {
  catalog = await (await fetch("./catalog.json")).json();
  model(type);
  await run();
} catch {
  $("error").textContent = "Falha ao carregar os modelos. Atualize a página.";
}
