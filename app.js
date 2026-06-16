const endpoints = [
  {
    host: "github.com",
    base: 42,
    jitter: 18,
    history: [48, 44, 51, 46, 43, 52, 49, 41, 45, 47, 50, 46],
  },
  {
    host: "beget.com",
    base: 68,
    jitter: 28,
    history: [74, 69, 83, 64, 71, 92, 76, 73, 68, 79, 85, 75],
  },
  {
    host: "api.endlessping.local",
    base: 120,
    jitter: 60,
    history: [118, 132, 148, 121, 164, 139, 152, 128, 144, 157, 135, 141],
  },
];

const state = {
  selected: 0,
  checks: 36,
  paused: false,
};

const endpointList = document.querySelector("#endpoint-list");
const selectedTarget = document.querySelector("#selected-target");
const onlineCount = document.querySelector("#online-count");
const averageLatency = document.querySelector("#average-latency");
const packetLoss = document.querySelector("#packet-loss");
const checkCount = document.querySelector("#check-count");
const canvas = document.querySelector("#latency-chart");
const context = canvas.getContext("2d");
const dialog = document.querySelector("#endpoint-dialog");
const endpointHost = document.querySelector("#endpoint-host");
const saveEndpoint = document.querySelector("#save-endpoint");
const addEndpoint = document.querySelector("#add-endpoint");
const pauseToggle = document.querySelector("#pause-toggle");
const livePill = document.querySelector("#live-pill");

function latencyStatus(latency) {
  if (latency > 170) return "down";
  if (latency > 115) return "warn";
  return "ok";
}

function nextLatency(endpoint) {
  const drift = Math.sin(Date.now() / 3400 + endpoint.host.length) * endpoint.jitter;
  const noise = (Math.random() - 0.5) * endpoint.jitter;
  return Math.max(16, Math.round(endpoint.base + drift + noise));
}

function statusLabel(status) {
  if (status === "down") return "Degraded";
  if (status === "warn") return "Slow";
  return "Online";
}

function renderEndpoints() {
  endpointList.innerHTML = "";

  endpoints.forEach((endpoint, index) => {
    const latest = endpoint.history[endpoint.history.length - 1];
    const status = latencyStatus(latest);
    const row = document.createElement("button");
    row.type = "button";
    row.className = `endpoint${state.selected === index ? " active" : ""}`;
    row.setAttribute("aria-pressed", String(state.selected === index));
    row.innerHTML = `
      <span class="status-dot ${status === "ok" ? "" : status}"></span>
      <span>
        <span class="endpoint-name">${endpoint.host}</span>
        <span class="endpoint-meta">${statusLabel(status)}</span>
      </span>
      <span class="endpoint-latency">${latest} ms</span>
    `;
    row.addEventListener("click", () => {
      state.selected = index;
      render();
    });
    endpointList.append(row);
  });
}

function renderSummary() {
  const latest = endpoints.map((endpoint) => endpoint.history[endpoint.history.length - 1]);
  const online = latest.filter((value) => latencyStatus(value) !== "down").length;
  const average = Math.round(latest.reduce((sum, value) => sum + value, 0) / latest.length);
  const loss = Math.round((latest.length - online) / latest.length * 100);

  onlineCount.textContent = `${online}/${endpoints.length}`;
  averageLatency.textContent = `${average} ms`;
  packetLoss.textContent = `${loss}%`;
  checkCount.textContent = String(state.checks);
  livePill.textContent = state.paused ? "Paused" : "Live";
  livePill.classList.toggle("paused", state.paused);
  pauseToggle.title = state.paused ? "Resume monitoring" : "Pause monitoring";
  pauseToggle.setAttribute("aria-label", state.paused ? "Resume monitoring" : "Pause monitoring");
  pauseToggle.firstElementChild.className = state.paused ? "play-icon" : "pause-icon";
}

function renderChart() {
  const endpoint = endpoints[state.selected];
  selectedTarget.textContent = endpoint.host;

  const width = canvas.width;
  const height = canvas.height;
  const padding = 46;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;
  const maxValue = Math.max(220, ...endpoint.history) + 20;

  context.clearRect(0, 0, width, height);
  context.lineWidth = 1;
  context.strokeStyle = "rgba(31, 41, 51, 0.11)";
  context.fillStyle = "#64748b";
  context.font = "700 18px system-ui, sans-serif";

  [50, 100, 150, 200].forEach((value) => {
    const y = height - padding - value / maxValue * chartHeight;
    context.beginPath();
    context.moveTo(padding, y);
    context.lineTo(width - padding, y);
    context.stroke();
    context.fillText(`${value}`, 10, y + 6);
  });

  const gradient = context.createLinearGradient(0, padding, 0, height - padding);
  gradient.addColorStop(0, "rgba(15, 139, 141, 0.32)");
  gradient.addColorStop(1, "rgba(15, 139, 141, 0.02)");

  const points = endpoint.history.map((value, index) => {
    const x = padding + index / (endpoint.history.length - 1) * chartWidth;
    const y = height - padding - value / maxValue * chartHeight;
    return { x, y, value };
  });

  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.lineTo(points[points.length - 1].x, height - padding);
  context.lineTo(points[0].x, height - padding);
  context.closePath();
  context.fillStyle = gradient;
  context.fill();

  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.strokeStyle = "#0f8b8d";
  context.lineWidth = 5;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.stroke();

  points.forEach((point) => {
    context.beginPath();
    context.arc(point.x, point.y, 5, 0, Math.PI * 2);
    context.fillStyle = "#ffffff";
    context.fill();
    context.strokeStyle = latencyStatus(point.value) === "ok" ? "#0f8b8d" : "#bd7a1d";
    context.lineWidth = 3;
    context.stroke();
  });
}

function render() {
  renderEndpoints();
  renderSummary();
  renderChart();
}

function tick() {
  if (state.paused) return;

  endpoints.forEach((endpoint) => {
    endpoint.history.push(nextLatency(endpoint));
    endpoint.history = endpoint.history.slice(-24);
  });
  state.checks += endpoints.length;
  render();
}

addEndpoint.addEventListener("click", () => {
  endpointHost.value = "";
  dialog.showModal();
  endpointHost.focus();
});

saveEndpoint.addEventListener("click", (event) => {
  const host = endpointHost.value.trim();
  if (!host) {
    event.preventDefault();
    endpointHost.focus();
    return;
  }

  endpoints.push({
    host,
    base: 70 + Math.round(Math.random() * 55),
    jitter: 30 + Math.round(Math.random() * 40),
    history: Array.from({ length: 12 }, () => 70 + Math.round(Math.random() * 75)),
  });
  state.selected = endpoints.length - 1;
  render();
});

pauseToggle.addEventListener("click", () => {
  state.paused = !state.paused;
  renderSummary();
});

render();
setInterval(tick, 2200);
