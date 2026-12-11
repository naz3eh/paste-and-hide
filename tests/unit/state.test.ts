import { describe, expect, it } from "vitest"
import { findingsReducer, initialFindingsState } from "../../src/core/state"
import type { Finding } from "../../src/core/types"

const auto: Finding = {
  id: "auto-1",
  type: "phone",
  box: { x: 1, y: 2, width: 3, height: 4 },
  enabled: true,
  source: "auto",
  label: "••10",
}

describe("findings state", () => {
  it("toggles one finding", () => {
    const state = findingsReducer(
      { ...initialFindingsState, findings: [auto] },
      { type: "toggle-finding", id: "auto-1" }
    )
    expect(state.findings[0].enabled).toBe(false)
  })

  it("toggles a whole type", () => {
    const state = findingsReducer(
      { ...initialFindingsState, findings: [auto, { ...auto, id: "auto-2", type: "email" }] },
      { type: "toggle-type", piiType: "phone", enabled: false }
    )
    expect(state.findings[0].enabled).toBe(false)
    expect(state.findings[1].enabled).toBe(true)
  })

  it("adds, deletes and restores a manual box", () => {
    let state = findingsReducer(initialFindingsState, {
      type: "add-manual",
      box: { x: 5, y: 5, width: 20, height: 20 },
    })
    expect(state.findings[0].type).toBe("manual")
    const manualId = state.findings[0].id
    state = findingsReducer(state, { type: "delete-manual", id: manualId })
    expect(state.findings).toHaveLength(0)
    state = findingsReducer(state, { type: "undo-manual" })
    expect(state.findings).toHaveLength(1)
    expect(state.findings[0].id).toBe(manualId)
  })

  it("undo removes the last added manual box", () => {
    let state = findingsReducer(initialFindingsState, {
      type: "add-manual",
      box: { x: 5, y: 5, width: 20, height: 20 },
    })
    state = findingsReducer(state, { type: "undo-manual" })
    expect(state.findings).toHaveLength(0)
  })

  it("sets global and per finding styles", () => {
    let state = findingsReducer(
      { ...initialFindingsState, findings: [auto] },
      { type: "set-global-style", style: "solid" }
    )
    expect(state.globalStyle).toBe("solid")
    state = findingsReducer(state, { type: "set-finding-style", id: "auto-1", style: "pixelate" })
    expect(state.findings[0].styleOverride).toBe("pixelate")
    state = findingsReducer(state, { type: "set-finding-style", id: "auto-1" })
    expect(state.findings[0].styleOverride).toBeUndefined()
  })
})
