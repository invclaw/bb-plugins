/** Scoped styles for the Model Routing sidebar footer disclosure. */
export const panelStyles = `
.mr-popover {
  --mr-line: color-mix(in srgb, var(--border) 78%, transparent);
  --mr-soft: color-mix(in srgb, var(--sidebar-accent, var(--muted)) 65%, transparent);
  --mr-card: color-mix(in srgb, var(--card, var(--background)) 92%, transparent);
  --mr-warn-text: var(--warning-text, var(--warning, #d97706));
  --mr-danger-text: color-mix(in srgb, var(--destructive) 88%, var(--foreground));
  --mr-good-text: color-mix(in srgb, var(--success, #16a34a) 80%, var(--foreground));
  min-width: 0;
  color: var(--sidebar-foreground, var(--foreground));
  background: transparent;
  font-size: 12px;
  line-height: 1.45;
  container: model-routing / inline-size;
}
.mr-popover *, .mr-popover *::before, .mr-popover *::after {
  box-sizing: border-box;
}
.mr-popover button, .mr-popover select, .mr-popover input {
  font-family: inherit;
}
.mr-popover button {
  cursor: pointer;
}
.mr-popover button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
.mr-popover button:focus-visible,
.mr-popover select:focus-visible,
.mr-popover input:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

.mr-head {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 10px 10px 8px;
}
.mr-brand {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-right: auto;
  min-width: 0;
}
.mr-brand-icon {
  width: 14px;
  height: 14px;
  color: var(--muted-foreground);
  flex-shrink: 0;
}
.mr-brand strong {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.mr-dirty-pill {
  padding: 0 5px;
  border-radius: 99px;
  font-size: 10px;
  font-weight: 500;
  color: var(--mr-warn-text);
  background: color-mix(in srgb, var(--warning, #d97706) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--warning, #d97706) 30%, transparent);
  white-space: nowrap;
}
.mr-icon-btn {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--muted-foreground);
  padding: 0;
  transition: background 0.14s, color 0.14s;
}
.mr-icon-btn:hover:enabled {
  background: var(--sidebar-accent, var(--muted));
  color: var(--foreground);
}
.mr-icon {
  width: 13px;
  height: 13px;
}
.mr-spin {
  animation: mr-spin 1.1s linear infinite;
}
@keyframes mr-spin {
  to { transform: rotate(360deg); }
}

.mr-body {
  padding: 0 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.mr-banner {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 7px;
  font-size: 11px;
  line-height: 1.4;
  border: 1px solid color-mix(in srgb, var(--warning, #d97706) 32%, var(--border));
  background: color-mix(in srgb, var(--warning, #d97706) 10%, transparent);
  color: var(--foreground);
}
.mr-banner-text {
  min-width: 0;
  overflow-wrap: anywhere;
}
.mr-banner-text strong {
  color: var(--mr-warn-text);
  font-weight: 600;
}
.mr-banner-meta {
  display: block;
  color: var(--muted-foreground);
  font-size: 10px;
  margin-top: 2px;
}
.mr-banner-btn {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid var(--mr-line);
  background: var(--background);
  color: var(--foreground);
  font-size: 10px;
}
.mr-banner-btn:hover:enabled {
  border-color: var(--primary);
}

.mr-tiers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 3px;
  padding: 3px;
  border-radius: 8px;
  background: var(--sidebar-accent, var(--muted));
}
.mr-tier-btn {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 5px 3px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted-foreground);
  font-size: 11px;
  line-height: 1.2;
  transition: background 0.14s, color 0.14s, border-color 0.14s;
}
.mr-tier-btn:hover {
  color: var(--foreground);
}
.mr-tier-btn[aria-pressed="true"] {
  background: var(--background);
  color: var(--foreground);
  border-color: var(--border);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--foreground) 6%, transparent);
  font-weight: 600;
}
.mr-tier-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.mr-tier-dot {
  width: 6px;
  height: 6px;
  border-radius: 99px;
  flex-shrink: 0;
}
.mr-tier-dot[data-tier="simple"] { background: #22c55e; }
.mr-tier-dot[data-tier="medium"] { background: #eab308; }
.mr-tier-dot[data-tier="complex"] { background: #ef4444; }
.mr-tier-dot[data-tier="advisor"] { background: #a855f7; }
.mr-tier-sub {
  font-size: 10px;
  color: var(--muted-foreground);
  font-variant-numeric: tabular-nums;
  font-weight: 400;
}
.mr-tier-badge {
  position: absolute;
  top: 3px;
  right: 4px;
  width: 5px;
  height: 5px;
  border-radius: 99px;
  background: var(--warning, #d97706);
}
.mr-tier-badge[data-kind="dirty"] {
  background: var(--primary);
}

.mr-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}
.mr-mode-select {
  height: 26px;
  padding: 0 22px 0 7px;
  border-radius: 6px;
  border: 1px solid var(--mr-line);
  background: var(--background);
  color: var(--foreground);
  font-size: 11px;
  cursor: pointer;
}
.mr-sync-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.mr-sync-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--muted-foreground);
  cursor: pointer;
  user-select: none;
}
.mr-sync-check input {
  margin: 0;
  accent-color: var(--primary);
}
.mr-link-btn {
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid var(--mr-line);
  background: transparent;
  color: var(--muted-foreground);
  font-size: 10px;
  white-space: nowrap;
}
.mr-link-btn:hover:enabled {
  background: var(--sidebar-accent, var(--muted));
  color: var(--foreground);
}

.mr-bar-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mr-bar-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 10px;
  color: var(--muted-foreground);
  font-variant-numeric: tabular-nums;
}
.mr-bar-track {
  display: flex;
  gap: 2px;
  height: 8px;
  width: 100%;
  border-radius: 99px;
  overflow: hidden;
  background: color-mix(in srgb, var(--foreground) 10%, transparent);
}
.mr-bar-seg {
  height: 100%;
  min-width: 3px;
  transition: width 0.2s ease, opacity 0.2s ease;
}
.mr-bar-seg[data-cooled="true"] {
  background-image: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--background) 38%, transparent) 0 3px,
    transparent 3px 6px
  );
  opacity: 0.65;
}
.mr-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 10px;
  color: var(--muted-foreground);
  font-variant-numeric: tabular-nums;
}
.mr-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.mr-legend-item strong {
  color: var(--foreground);
  font-weight: 600;
}
.mr-swatch {
  width: 7px;
  height: 7px;
  border-radius: 99px;
  flex-shrink: 0;
}
.mr-swatch[data-paused="true"] {
  background: transparent !important;
  border: 1.5px solid var(--muted-foreground);
  opacity: 0.55;
}

.mr-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mr-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 7px 8px 7px 10px;
  border-radius: 7px;
  border: 1px solid var(--mr-line);
  background: var(--mr-card);
  box-shadow: inset 3px 0 0 var(--mr-row-accent, transparent);
  transition: opacity 0.14s, border-color 0.14s;
}
.mr-row[data-paused="true"] {
  opacity: 0.62;
  border-style: dashed;
  box-shadow: none;
}
.mr-row[data-invalid="true"] {
  border-color: color-mix(in srgb, var(--destructive) 45%, var(--border));
}
.mr-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.mr-row-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.mr-row-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}
.mr-provider-badge-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  overflow: visible;
  color: var(--foreground);
}
.mr-provider-icon {
  width: 15px;
  height: 15px;
}
.mr-alias {
  font-size: 12px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mr-pill {
  flex-shrink: 0;
  padding: 0 4px;
  border-radius: 4px;
  font-size: 9.5px;
  line-height: 1.5;
  white-space: nowrap;
}
.mr-pill--paused {
  color: var(--muted-foreground);
  background: var(--mr-soft);
}
.mr-pill--cooldown {
  color: var(--mr-warn-text);
  background: color-mix(in srgb, var(--warning, #d97706) 14%, transparent);
}
.mr-pill--error {
  color: var(--mr-danger-text);
  background: color-mix(in srgb, var(--destructive) 12%, transparent);
}
.mr-row-model {
  flex: 1;
  min-width: 0;
  font-size: 10.5px;
  color: var(--muted-foreground);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mr-row-controls {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.mr-pct {
  min-width: 32px;
  text-align: right;
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--foreground);
}
.mr-pct[data-zero="true"] {
  color: var(--muted-foreground);
  font-weight: 400;
}
.mr-stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--mr-line);
  border-radius: 6px;
  background: var(--background);
  overflow: hidden;
}
.mr-step-btn {
  display: grid;
  place-items: center;
  width: 22px;
  height: 24px;
  border: 0;
  background: transparent;
  color: var(--foreground);
  font-size: 12px;
  line-height: 1;
  padding: 0;
}
.mr-step-btn:hover:enabled {
  background: var(--sidebar-accent, var(--muted));
}
.mr-weight-input {
  width: 32px;
  height: 24px;
  border: 0;
  border-left: 1px solid var(--mr-line);
  border-right: 1px solid var(--mr-line);
  background: transparent;
  color: var(--foreground);
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  padding: 0 2px;
  appearance: textfield;
  -moz-appearance: textfield;
}
.mr-weight-input::-webkit-inner-spin-button,
.mr-weight-input::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
.mr-mini-btn {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--muted-foreground);
  padding: 0;
}
.mr-mini-btn:hover:enabled {
  background: var(--sidebar-accent, var(--muted));
  color: var(--foreground);
}
.mr-mini-btn--danger:hover:enabled {
  color: var(--mr-danger-text);
  background: color-mix(in srgb, var(--destructive) 12%, transparent);
}
.mr-rank {
  min-width: 20px;
  text-align: center;
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--muted-foreground);
}

.mr-add-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mr-quick-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.mr-quick-label {
  font-size: 10px;
  color: var(--muted-foreground);
  white-space: nowrap;
}
.mr-quick-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 7px;
  border-radius: 99px;
  border: 1px solid var(--mr-line);
  background: var(--mr-card);
  color: var(--foreground);
  font-size: 10.5px;
  white-space: nowrap;
  transition: border-color 0.14s, background 0.14s;
}
.mr-quick-chip:hover:enabled {
  border-color: var(--primary);
  background: var(--sidebar-accent, var(--muted));
}
.mr-add-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px dashed var(--mr-line);
  background: transparent;
  color: var(--muted-foreground);
  font-size: 11px;
  font-weight: 500;
  transition: border-color 0.14s, color 0.14s, background 0.14s;
}
.mr-add-trigger:hover:enabled {
  border-style: solid;
  border-color: color-mix(in srgb, var(--primary) 50%, var(--border));
  color: var(--foreground);
  background: var(--mr-card);
}

.mr-add-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--primary) 35%, var(--border));
  background: var(--mr-card);
}
.mr-add-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.mr-add-card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--foreground);
}
.mr-picker-host {
  width: 100%;
  min-width: 0;
}
.mr-popover .mr-bb-picker {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  justify-content: space-between;
  height: auto;
  min-height: 30px;
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid var(--mr-line);
  background: var(--background);
  color: var(--foreground);
  font-size: 12px;
  line-height: 1.35;
}
.mr-popover .mr-bb-picker:hover {
  border-color: color-mix(in srgb, var(--primary) 45%, var(--border));
  background: var(--background);
}
.mr-popover .mr-bb-picker > span {
  min-width: 0;
  flex: 1;
}
.mr-add-fields {
  display: flex;
  align-items: flex-end;
  gap: 6px;
}
.mr-field {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.mr-field--weight {
  flex: 0 0 auto;
}
.mr-field-label {
  font-size: 10.5px;
  color: var(--muted-foreground);
}
.mr-alias-input {
  width: 100%;
  min-width: 0;
  height: 26px;
  padding: 0 7px;
  border-radius: 6px;
  border: 1px solid var(--mr-line);
  background: var(--background);
  color: var(--foreground);
  font-size: 12px;
  line-height: 1.2;
}
.mr-add-hint {
  font-size: 10.5px;
  color: var(--muted-foreground);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.mr-add-hint[data-tone="warn"] {
  color: var(--mr-warn-text);
}
.mr-add-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.mr-alert {
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 11px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  border: 1px solid color-mix(in srgb, var(--destructive) 30%, var(--border));
  background: color-mix(in srgb, var(--destructive) 8%, transparent);
  color: var(--mr-danger-text);
}
.mr-empty {
  padding: 16px 10px;
  border: 1px dashed var(--mr-line);
  border-radius: 8px;
  text-align: center;
  color: var(--muted-foreground);
  font-size: 11px;
  line-height: 1.6;
}

.mr-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--mr-line);
}
.mr-footer-meta {
  font-size: 10px;
  color: var(--muted-foreground);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mr-footer-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.mr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid var(--mr-line);
  background: var(--background);
  color: var(--foreground);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}
.mr-btn:hover:enabled {
  background: var(--sidebar-accent, var(--muted));
}
.mr-btn--primary {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--primary-foreground, #ffffff);
}
.mr-btn--primary:hover:enabled {
  opacity: 0.92;
  background: var(--primary);
}

/* Match Aina coarse-pointer sizing: bump touch-editable inputs to 16px on touch devices only. */
@media (pointer: coarse) {
  .mr-icon-btn { width: 34px; height: 34px; }
  .mr-step-btn { width: 30px; height: 34px; }
  .mr-weight-input { width: 42px; height: 34px; font-size: 16px; }
  .mr-alias-input { height: 36px; font-size: 16px; }
  .mr-mini-btn { width: 30px; height: 30px; }
  .mr-mode-select { font-size: 16px; height: 36px; }
  .mr-popover .mr-bb-picker { min-height: 36px; }
  .mr-add-trigger, .mr-btn { height: 34px; }
  .mr-quick-chip { height: 28px; }
}
@media (prefers-reduced-motion: reduce) {
  .mr-popover *, .mr-popover *::before, .mr-popover *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;
