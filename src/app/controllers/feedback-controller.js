/**
 * 反馈页面交互：从本地岗位池生成可选关联岗位，并向托管后端提交反馈。
 * 选择关联岗位时提交该岗位的 JD 与已生成工作流结果快照；不提交简历原文或附件。
 */
import { backendUrl } from "../../shared/backend/config.js";
import { getInstallationId } from "../../shared/backend/usage.js";
import { qs, qsa } from "../../shared/ui/dom.js";
import { currentJob, state } from "../runtime.js";

const MAX_FEEDBACK_LENGTH = 500;
// 一键评价只在当前扩展会话内去重，不写入岗位/简历业务数据；重新生成结果会得到新 key。
const quickRatings = new Map();
// 每个静态反馈栏独立维护提示恢复计时器，切换岗位时必须取消旧计时器，避免迟到更新串页。
const quickFeedbackTimers = new WeakMap();
export function bindFeedbackEvents() {
  const content = qs("#feedbackContent");
  content.addEventListener("input", () => {
    qs("#feedbackCount").textContent = `${content.value.length} / ${MAX_FEEDBACK_LENGTH}`;
    qs("#feedbackSubmitBtn").disabled = !content.value.trim();
    setFeedbackStatus("");
  });
  qs("#feedbackForm").addEventListener("submit", submitFeedback);
  document.addEventListener("click", submitQuickFeedback);
}

export function renderQuickFeedback() {
  const job = currentJob();
  qsa(".result-feedback").forEach((bar) => {
    const key = quickFeedbackKey(job, bar.dataset.feedbackModule);
    if (bar.dataset.feedbackKey === key) return;
    clearTimeout(quickFeedbackTimers.get(bar));
    bar.dataset.feedbackKey = key;
    const rating = quickRatings.get(key) || "";
    bar.querySelectorAll("[data-rating]").forEach((button) => {
      button.disabled = Boolean(rating);
      button.classList.toggle("is-selected", button.dataset.rating === rating);
    });
    bar.querySelector(".result-feedback-label").textContent = "有帮助吗？";
  });
}

function quickFeedbackKey(job, module) {
  // 评价必须绑定“岗位 + 模块 + 结果版本”。Revision 没有独立 updatedAt，使用建议正文哈希区分重生成结果。
  const version = module === "deep_analysis" ? job.deepAnalysis?.updatedAt
    : module === "greeting" ? job.greeting?.updatedAt
      : module === "resume_revision" ? quickValueHash(job.resumeMatch?.result?.revisions)
        : job.resumeMatch?.updatedAt;
  return `${job.id || "none"}:${module}:${version || "none"}`;
}

function quickValueHash(value) {
  const text = JSON.stringify(value || []);
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  return hash.toString(36);
}

export async function quickFeedbackPayload(job, module, rating, installationId) {
  const snapshot = feedbackWorkflowSnapshot(job);
  // 数据最小化边界：只附带被评价模块，不把其他 AI 结果或简历原文一起发送。
  return {
    installation_id: installationId,
    type: rating === "helpful" ? "result_helpful" : "result_unhelpful",
    content: `quick_rating:${module}`,
    job_id: job.id,
    job_title: job.title || null,
    jd_content: job.description || null,
    deep_analysis_result: module === "deep_analysis" ? snapshot.deepAnalysis : null,
    match_result: module === "resume_match" ? snapshot.match : null,
    revision_result: module === "resume_revision" ? snapshot.revision : null,
    greeting_result: module === "greeting" ? snapshot.greeting : null
  };
}

async function submitQuickFeedback(event) {
  const button = event.target.closest(".result-feedback [data-rating]");
  if (!button || button.disabled) return;
  const bar = button.closest(".result-feedback");
  const buttons = [...bar.querySelectorAll("[data-rating]")];
  const status = bar.querySelector(".result-feedback-label");
  const feedbackKey = bar.dataset.feedbackKey;
  // 在 await 前冻结岗位引用与结果 key；用户切换岗位后，迟到响应只能写入原结果的会话评价。
  const job = currentJob();
  buttons.forEach((item) => { item.disabled = true; });
  status.textContent = "提交中…";
  try {
    const payload = await quickFeedbackPayload(job, bar.dataset.feedbackModule, button.dataset.rating, await getInstallationId());
    const response = await fetch(backendUrl("/api/feedback"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw new Error();
    quickRatings.set(feedbackKey, button.dataset.rating);
    if (bar.dataset.feedbackKey !== feedbackKey) return;
    button.classList.add("is-selected");
    status.textContent = "感谢反馈";
    restoreQuickFeedbackLabel(bar, status);
  } catch {
    buttons.forEach((item) => { item.disabled = false; });
    status.textContent = "提交失败";
    restoreQuickFeedbackLabel(bar, status);
  }
}

function restoreQuickFeedbackLabel(bar, status) {
  // 状态文案原位短暂展示，固定占位保证反馈前后不发生横向跳动。
  clearTimeout(quickFeedbackTimers.get(bar));
  const timer = setTimeout(() => {
    status.textContent = "有帮助吗？";
    quickFeedbackTimers.delete(bar);
  }, 2000);
  quickFeedbackTimers.set(bar, timer);
}

export function renderFeedbackJobs() {
  const select = qs("#feedbackJob");
  const selected = select.value;
  const options = state.jobs.map((job) => {
    const option = document.createElement("option");
    option.value = job.id;
    option.textContent = `${job.title || "未命名岗位"}｜${job.company || "公司待核对"}`;
    return option;
  });
  select.replaceChildren(new Option("不关联岗位", ""), ...options);
  if ([...select.options].some((option) => option.value === selected)) select.value = selected;
}

export function feedbackWorkflowSnapshot(job) {
  if (!job) return {
    deepAnalysis: null,
    match: null,
    revision: null,
    greeting: null
  };

  const storedMatch = job.resumeMatch && typeof job.resumeMatch === "object" ? job.resumeMatch : null;
  const matchResult = storedMatch?.result && typeof storedMatch.result === "object" ? storedMatch.result : null;
  const {
    revisions,
    revisionError,
    revisionCompleted,
    revisionUsage,
    ...matchWithoutRevision
  } = matchResult || {};

  return {
    // 保持 chrome.storage 中的派生结果结构，连同依赖版本和 resultId 一起保存，便于复现 Bad Case。
    deepAnalysis: job.deepAnalysis || null,
    match: storedMatch ? { ...storedMatch, result: matchResult ? matchWithoutRevision : null } : null,
    revision: matchResult ? {
      revisions: Array.isArray(revisions) ? revisions : [],
      revisionError: revisionError || null,
      revisionCompleted: Boolean(revisionCompleted),
      revisionUsage: revisionUsage || null
    } : null,
    greeting: job.greeting || null
  };
}

async function submitFeedback(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const content = qs("#feedbackContent").value.trim();
  if (!content) return;

  const submitButton = qs("#feedbackSubmitBtn");
  submitButton.disabled = true;
  submitButton.textContent = "提交中…";
  setFeedbackStatus("");
  try {
    const data = new FormData(form);
    const jobId = String(data.get("jobId") || "");
    const job = jobId ? state.jobs.find((item) => item.id === jobId) : null;
    const snapshot = feedbackWorkflowSnapshot(job);
    const payload = {
      installation_id: await getInstallationId(),
      type: String(data.get("type") || ""),
      content,
      job_id: job?.id || null,
      job_title: job?.title || null,
      jd_content: job?.description || null,
      deep_analysis_result: snapshot.deepAnalysis,
      match_result: snapshot.match,
      revision_result: snapshot.revision,
      greeting_result: snapshot.greeting
    };
    const response = await fetch(backendUrl("/api/feedback"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw new Error("反馈服务暂时不可用，请稍后重试。");
    form.reset();
    qs("#feedbackCount").textContent = `0 / ${MAX_FEEDBACK_LENGTH}`;
    setFeedbackStatus("感谢反馈，我们已收到。", "ok");
  } catch (error) {
    setFeedbackStatus(error.message || "提交失败，请稍后重试。", "error");
  } finally {
    submitButton.disabled = !qs("#feedbackContent").value.trim();
    submitButton.textContent = "提交反馈";
  }
}

function setFeedbackStatus(message, kind = "") {
  const status = qs("#feedbackStatus");
  status.textContent = message;
  status.className = `feedback-status${kind ? ` ${kind}` : ""}`;
}
