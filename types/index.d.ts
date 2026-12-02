export type FoldState = {
  /** First words of each folded text, in order, repeats included. */
  texts: string[]
  /** Tool results that came back as errors while the fold gathered. */
  errors: number
}

export type FoldsState = {
  /** The folds, oldest first. */
  folds: FoldState[]
  /**
   * First words of the texts no fold may take, as a fixed-size bit set (`fold.ts`): each text an
   * exchange with no Hush message kept, a subagent's texts and the texts of dropped folds.
   */
  loose: string
}

export type ViewState = {
  /** The finished exchanges. */
  past: FoldsState
  /** The current exchange, built again on each row: its folds and the first words it keeps drawn. */
  now: { folds: FoldState[]; shown: string[] }
}

declare module 'claude-code' {
  interface PluginState {
    hush: {
      /** The session's folds, finished and current in one value, so no row flickers between them. */
      view: Shaped<ViewState>
      /** The heads of the folds the person opened. */
      open: Shaped<string[]>
      /** Cached UI language for this session ('es', 'en', or '' before session start). */
      lang: Shaped<'' | 'es' | 'en'>
    }
  }
}
