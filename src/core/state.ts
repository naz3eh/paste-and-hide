import type { Box, Finding, PiiType, RedactionStyle } from "./types"

export type FindingsState = {
  findings: Finding[]
  globalStyle: RedactionStyle
  nextManualId: number
  manualUndo: Array<
    | { kind: "add"; id: string }
    | { kind: "delete"; finding: Finding; index: number }
  >
}

export type FindingsAction =
  | { type: "set-findings"; findings: Finding[] }
  | { type: "toggle-finding"; id: string }
  | { type: "toggle-type"; piiType: PiiType; enabled: boolean }
  | { type: "add-manual"; box: Box }
  | { type: "delete-manual"; id: string }
  | { type: "undo-manual" }
  | { type: "set-global-style"; style: RedactionStyle }
  | { type: "set-finding-style"; id: string; style?: RedactionStyle }
  | { type: "reset" }

export const initialFindingsState: FindingsState = {
  findings: [],
  globalStyle: "blur",
  nextManualId: 1,
  manualUndo: [],
}

function toggleFinding(findings: Finding[], id: string): Finding[] {
  return findings.map((finding) =>
    finding.id === id ? { ...finding, enabled: !finding.enabled } : finding
  )
}

export function findingsReducer(state: FindingsState, action: FindingsAction): FindingsState {
  switch (action.type) {
    case "set-findings":
      return {
        ...state,
        findings: action.findings,
        nextManualId: 1,
        manualUndo: [],
      }
    case "toggle-finding":
      return { ...state, findings: toggleFinding(state.findings, action.id) }
    case "toggle-type":
      return {
        ...state,
        findings: state.findings.map((finding) =>
          finding.type === action.piiType ? { ...finding, enabled: action.enabled } : finding
        ),
      }
    case "add-manual": {
      const finding: Finding = {
        id: `manual-${state.nextManualId}`,
        type: "manual",
        box: action.box,
        enabled: true,
        source: "manual",
        label: "Manual box",
      }
      return {
        ...state,
        findings: [...state.findings, finding],
        nextManualId: state.nextManualId + 1,
        manualUndo: [...state.manualUndo, { kind: "add", id: finding.id }],
      }
    }
    case "delete-manual": {
      const index = state.findings.findIndex(
        (finding) => finding.id === action.id && finding.type === "manual"
      )
      if (index < 0) return state
      const finding = state.findings[index]
      return {
        ...state,
        findings: state.findings.filter((item) => item.id !== action.id),
        manualUndo: [...state.manualUndo, { kind: "delete", finding, index }],
      }
    }
    case "undo-manual": {
      const last = state.manualUndo[state.manualUndo.length - 1]
      if (!last) return state
      const manualUndo = state.manualUndo.slice(0, -1)
      if (last.kind === "add") {
        return {
          ...state,
          findings: state.findings.filter((finding) => finding.id !== last.id),
          manualUndo,
        }
      }
      const findings = [...state.findings]
      findings.splice(Math.min(last.index, findings.length), 0, last.finding)
      return { ...state, findings, manualUndo }
    }
    case "set-global-style":
      return { ...state, globalStyle: action.style }
    case "set-finding-style":
      return {
        ...state,
        findings: state.findings.map((finding) => {
          if (finding.id !== action.id) return finding
          const next = { ...finding }
          if (action.style) next.styleOverride = action.style
          else delete next.styleOverride
          return next
        }),
      }
    case "reset":
      return { ...initialFindingsState, globalStyle: state.globalStyle }
  }
}
