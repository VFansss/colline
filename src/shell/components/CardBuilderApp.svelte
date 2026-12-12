<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import {
    DECK_CARD_H,
    DECK_CARD_W,
    sanitizeDeckFileName,
    type CardCropTransform,
    type CardFrameMode,
    type CardSlotDescriptor,
  } from '../../core/cardBuilder';
  import type { WindowBounds } from '../../core/storage';
  import { m } from '../../paraglide/messages';
  import {
    CardDeckDraftStore,
    attachCropController,
    exportPosterAsPngBlob,
    extractClipboardPastePayload,
    loadImageFromBlob,
    loadImageFromUrl,
    readImageFromNavigatorClipboard,
    renderDeckSheetPoster,
    type CropControllerHandle,
  } from '../../renderer/cardBuilder';
  import { loadDeckSheetFromBuffer } from '../../renderer/solitaire';
  import { createWindowFrame } from '../desktop/windowFrame';
  import { drawCardBuilderIcon } from '../icons';
  import '../styles/cardBuilder.css';

  interface ExportPreviewState {
    readonly blob: Blob;
    readonly url: string;
    readonly filename: string;
  }

  interface Props {
    focused: boolean;
    minimized: boolean;
    maximized: boolean;
    bounds?: WindowBounds | undefined;
    zIndex: number;
    aboutOpen: boolean;
    onFocus: () => void;
    onMinimize: () => void;
    onToggleMaximize: () => void;
    onCommitBounds?: (bounds: WindowBounds) => void;
    onClose: () => void;
  }

  let {
    focused,
    minimized,
    maximized,
    bounds,
    zIndex,
    aboutOpen,
    onFocus,
    onMinimize,
    onToggleMaximize,
    onCommitBounds,
    onClose,
  }: Props = $props();

  const store = new CardDeckDraftStore();
  let cropController: CropControllerHandle | null = null;
  let actualSizeCanvasEl: HTMLCanvasElement | null = null;
  let activePreviewUrl: string | null = null;

  let selectedSlotId = $state<number>(1);
  let deckTitle = $state<string>(untrack(() => m.cb_default_deck_name()));
  let urlInput = $state<string>('');
  let showHelp = $state<boolean>(true);
  let isDragOverDropZone = $state<boolean>(false);
  let isExporting = $state<boolean>(false);
  let statusNotice = $state<{ text: string; isError: boolean } | null>(null);
  let previewNotice = $state<{ text: string; isError: boolean } | null>(null);
  let deckRevision = $state<number>(0);
  let customCount = $state<number>(0);
  let activeMode = $state<CardFrameMode>('framed');
  let activeZoom = $state<number>(1);
  let activeHasCustom = $state<boolean>(false);
  let copiedStyleSourceId = $state<number | null>(null);
  let exportPreview = $state.raw<ExportPreviewState | null>(null);

  let selectedSlot = $derived<CardSlotDescriptor>(store.getSlot(selectedSlotId));
  let selectedSlotIndex = $derived(store.getSlotIndex(selectedSlotId));
  let selectedSlotLabel = $derived(formatSlotLabel(selectedSlot));
  let copiedStyleSourceCode = $derived<string | null>(
    copiedStyleSourceId !== null
      ? formatShortCode(store.getSlot(copiedStyleSourceId))
      : null,
  );

  const slotRows = $derived([
    {
      key: 'clubs',
      label: m.cb_row_clubs(),
      slots: store.allSlots.slice(0, 13),
    },
    {
      key: 'diamonds',
      label: m.cb_row_diamonds(),
      slots: store.allSlots.slice(13, 26),
    },
    {
      key: 'hearts',
      label: m.cb_row_hearts(),
      slots: store.allSlots.slice(26, 39),
    },
    {
      key: 'spades',
      label: m.cb_row_spades(),
      slots: store.allSlots.slice(39, 52),
    },
    {
      key: 'backs',
      label: m.cb_row_backs(),
      slots: store.allSlots.slice(52),
    },
  ]);

  const { attachFrame, syncFrame } = createWindowFrame({
    resizable: true,
    minWidth: 740,
    minHeight: 480,
    mobileBreakpoint: 615,
    isMaximized: () => maximized,
    getBounds: () => bounds,
    onFocus: () => onFocus(),
    onToggleMaximize: () => onToggleMaximize(),
    onCommitBounds: (b) => onCommitBounds?.(b),
  });

  function formatShortCode(slot: CardSlotDescriptor): string {
    if (slot.kind === 'back') {
      return `#${slot.id}`;
    }
    const suitSymbols = ['♣', '♦', '♥', '♠'] as const;
    const rankStr =
      slot.rank === 1
        ? 'A'
        : slot.rank === 11
          ? 'J'
          : slot.rank === 12
            ? 'Q'
            : slot.rank === 13
              ? 'K'
              : String(slot.rank);
    return `${rankStr}${suitSymbols[slot.suit ?? 0]}`;
  }

  function formatSlotLabel(slot: CardSlotDescriptor): string {
    if (slot.kind === 'back') {
      return m.cb_back_label({ id: String(slot.id) });
    }
    const suitNames = [
      m.cb_suit_clubs(),
      m.cb_suit_diamonds(),
      m.cb_suit_hearts(),
      m.cb_suit_spades(),
    ] as const;
    const rankNames: Record<number, string> = {
      1: m.cb_rank_ace(),
      11: m.cb_rank_jack(),
      12: m.cb_rank_queen(),
      13: m.cb_rank_king(),
    };
    const rankName = rankNames[slot.rank ?? 1] ?? String(slot.rank);
    const suitName = suitNames[slot.suit ?? 0];
    return `${m.cb_card_of({ rank: rankName, suit: suitName })} (${formatShortCode(slot)})`;
  }

  function syncEditorFieldsForSlot(slotId: number): void {
    const summary = store.getSummary(slotId);
    customCount = summary.customCount;
    activeHasCustom = summary.activeHasCustom;
    activeMode = summary.activeMode;
    activeZoom = summary.activeZoom;
    copiedStyleSourceId = summary.copiedSourceSlotId;
  }

  function syncCropController(slotId = selectedSlotId): void {
    cropController?.updateState(store.getControllerState(slotId));
  }

  function commitDeckChange(): void {
    deckRevision += 1;
    syncEditorFieldsForSlot(selectedSlotId);
    syncCropController(selectedSlotId);
  }

  function showNotice(text: string, isError = false): void {
    statusNotice = { text, isError };
  }

  function commitCropForSelectedSlot(crop: CardCropTransform): void {
    activeZoom = store.setSlotCrop(selectedSlotId, crop, true);
    deckRevision += 1;
  }

  function selectSlot(slotId: number): void {
    selectedSlotId = slotId;
    syncEditorFieldsForSlot(slotId);
    syncCropController(slotId);
  }

  function stepSlot(delta: number): void {
    const nextIdx =
      (selectedSlotIndex + delta + store.allSlots.length) %
      store.allSlots.length;
    const target = store.allSlots[nextIdx];
    if (target) {
      selectSlot(target.id);
    }
  }

  function handleModeChange(mode: CardFrameMode): void {
    activeMode = mode;
    store.setSlotMode(selectedSlotId, mode);
    commitDeckChange();
  }

  function handleZoomInput(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    const zoomVal = Number.parseFloat(input.value);
    if (!store.setSlotZoomPreview(selectedSlotId, zoomVal)) return;
    activeZoom = zoomVal;
    syncCropController(selectedSlotId);
  }

  function handleZoomCommit(): void {
    store.commitSlotSprite(selectedSlotId);
    deckRevision += 1;
  }

  function handleResetCrop(): void {
    store.resetSlotCrop(selectedSlotId);
    commitDeckChange();
  }

  function handleApplyToAllBacks(): void {
    if (!store.applyBackToAll(selectedSlotId)) return;
    commitDeckChange();
    showNotice(m.cb_status_applied_all_backs());
  }

  function handleCopyStyle(): void {
    if (!store.copySlotStyle(selectedSlotId)) return;
    syncEditorFieldsForSlot(selectedSlotId);
    showNotice(m.cb_status_copied_style({ label: selectedSlotLabel }));
  }

  function handlePasteStyle(): void {
    if (!store.pasteSlotStyle(selectedSlotId)) return;
    commitDeckChange();
    showNotice(m.cb_status_pasted_style({ label: selectedSlotLabel }));
  }

  function handleResetSelectedCard(): void {
    store.resetSlot(selectedSlotId);
    commitDeckChange();
    showNotice(m.cb_status_reset_card({ label: selectedSlotLabel }));
  }

  function handleResetAllCards(): void {
    store.resetAll();
    commitDeckChange();
    showNotice(m.cb_status_reset_all());
  }

  async function applyBlobToSelectedSlot(
    blob: Blob,
    successText: string,
  ): Promise<void> {
    try {
      const img = await loadImageFromBlob(blob);
      store.setSlotImage(selectedSlotId, img);
      commitDeckChange();
      showNotice(successText);
    } catch {
      showNotice(m.cb_err_invalid_image(), true);
    }
  }

  async function handleCardFileInput(e: Event): Promise<void> {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    await applyBlobToSelectedSlot(
      file,
      m.cb_status_loaded_file({ label: selectedSlotLabel }),
    );
  }

  async function handleLoadUrl(): Promise<void> {
    const raw = urlInput.trim();
    if (!raw) {
      showNotice(m.cb_err_invalid_url(), true);
      return;
    }
    const result = await loadImageFromUrl(raw);
    if (result.kind === 'invalid_url') {
      showNotice(m.cb_err_invalid_url(), true);
      return;
    }
    if (result.kind === 'cors_or_load_error') {
      showNotice(m.cb_err_cors(), true);
      return;
    }
    store.setSlotImage(selectedSlotId, result.image);
    urlInput = '';
    commitDeckChange();
    showNotice(m.cb_status_loaded_url({ label: selectedSlotLabel }));
  }

  async function handlePasteButton(): Promise<void> {
    const res = await readImageFromNavigatorClipboard();
    if (res.kind === 'ok') {
      store.setSlotImage(selectedSlotId, res.image);
      commitDeckChange();
      showNotice(m.cb_status_pasted({ label: selectedSlotLabel }));
      return;
    }
    showNotice(m.cb_err_clipboard_empty(), true);
  }

  async function handleWindowPaste(e: ClipboardEvent): Promise<void> {
    if (!focused || minimized || aboutOpen || exportPreview !== null) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
    ) {
      return;
    }
    const payload = extractClipboardPastePayload(e.clipboardData);
    if (payload.file) {
      e.preventDefault();
      await applyBlobToSelectedSlot(
        payload.file,
        m.cb_status_pasted({ label: selectedSlotLabel }),
      );
      return;
    }
    if (payload.urlText) {
      e.preventDefault();
      urlInput = payload.urlText;
      await handleLoadUrl();
    }
  }

  async function handleImportDeckPng(e: Event): Promise<void> {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const parsed = await loadDeckSheetFromBuffer(buffer, file.type);
      store.importLibrary(parsed);
      commitDeckChange();
      showNotice(
        m.cb_status_imported_deck({
          faces: String(parsed.faces.size),
          backs: String(parsed.backs.size),
        }),
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : m.byor_invalid(), true);
    }
  }

  function closeExportPreview(): void {
    if (activePreviewUrl) {
      URL.revokeObjectURL(activePreviewUrl);
      activePreviewUrl = null;
    }
    previewNotice = null;
    exportPreview = null;
  }

  async function handleExportPreview(): Promise<void> {
    if (isExporting) return;
    isExporting = true;
    try {
      const exportMap = store.buildExportSpriteMap();
      const cleanTitle = deckTitle.trim() || m.cb_default_deck_name();
      const customTotal = store.getCustomCount();
      const posterCanvas = await renderDeckSheetPoster(exportMap, {
        deckTitle: cleanTitle,
        customCount: customTotal,
        cardsSummary: m.cb_poster_summary({
          title: cleanTitle,
          custom: String(customTotal),
        }),
        dropHint: m.cb_poster_drop_hint(),
      });
      const blob = await exportPosterAsPngBlob(posterCanvas);
      if (activePreviewUrl) {
        URL.revokeObjectURL(activePreviewUrl);
      }
      const url = URL.createObjectURL(blob);
      activePreviewUrl = url;
      previewNotice = null;
      exportPreview = {
        blob,
        url,
        filename: sanitizeDeckFileName(cleanTitle),
      };
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : m.cb_err_invalid_image(),
        true,
      );
    } finally {
      isExporting = false;
    }
  }

  function handleDownloadExport(): void {
    if (!exportPreview) return;
    const link = document.createElement('a');
    link.href = exportPreview.url;
    link.download = exportPreview.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleCopyExportPng(): Promise<void> {
    if (!exportPreview) return;
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.write &&
      typeof ClipboardItem !== 'undefined'
    ) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': exportPreview.blob }),
        ]);
        previewNotice = { text: m.cb_status_copied_png(), isError: false };
        return;
      } catch {
        // Fall through to right-click instruction notice
      }
    }
    previewNotice = { text: m.cb_status_copy_fallback(), isError: true };
  }

  function handleDropZoneOver(e: DragEvent): void {
    if (e.dataTransfer?.types.includes('Files')) {
      e.preventDefault();
      isDragOverDropZone = true;
    }
  }

  function handleDropZoneLeave(e: DragEvent): void {
    const target = e.currentTarget as HTMLElement;
    const related = e.relatedTarget as Node | null;
    if (!related || !target.contains(related)) {
      isDragOverDropZone = false;
    }
  }

  async function handleDropZoneDrop(e: DragEvent): Promise<void> {
    e.preventDefault();
    isDragOverDropZone = false;
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    await applyBlobToSelectedSlot(
      file,
      m.cb_status_loaded_file({ label: selectedSlotLabel }),
    );
  }

  function handleKeyDown(e: KeyboardEvent): void {
    if (!focused || minimized || aboutOpen) {
      return;
    }
    if (e.key === 'Escape' && exportPreview) {
      e.preventDefault();
      e.stopPropagation();
      closeExportPreview();
    }
  }

  const attachPreviewCanvas: Attachment<HTMLCanvasElement> = (node) => {
    const ctrl = attachCropController(
      {
        previewCanvas: node,
        actualSizeCanvas: actualSizeCanvasEl,
        defaultAtlas: store.defaultAtlas,
        onCropLiveChange: (crop) => {
          activeZoom = store.setSlotCrop(selectedSlotId, crop, false);
        },
        onCommit: (crop) => {
          commitCropForSelectedSlot(crop);
        },
      },
      untrack(() => store.getControllerState(selectedSlotId)),
    );
    cropController = ctrl;
    return () => {
      ctrl.destroy();
      if (cropController === ctrl) {
        cropController = null;
      }
    };
  };

  const attachActualSizeCanvas: Attachment<HTMLCanvasElement> = (node) => {
    actualSizeCanvasEl = node;
    cropController?.setActualSizeCanvas(node);
    return () => {
      if (actualSizeCanvasEl === node) {
        actualSizeCanvasEl = null;
        cropController?.setActualSizeCanvas(null);
      }
    };
  };

  const attachPreviewCleanup: Attachment<HTMLDivElement> = () => {
    return () => {
      if (activePreviewUrl) {
        URL.revokeObjectURL(activePreviewUrl);
        activePreviewUrl = null;
      }
    };
  };

  function paintThumb(
    slotId: number,
    revision: number,
  ): Attachment<HTMLCanvasElement> {
    return (node) => {
      void revision;
      const ctx = node.getContext('2d');
      if (!ctx) return;
      const sprite = store.getSprite(slotId);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, node.width, node.height);
      if (sprite) {
        ctx.drawImage(sprite, 0, 0, node.width, node.height);
      }
    };
  }
</script>

<svelte:window onpaste={handleWindowPaste} onkeydowncapture={handleKeyDown} />

<div
  {@attach attachPreviewCleanup}
  {@attach attachFrame}
  {@attach syncFrame}
  class={[
    'win2k-window',
    'card-builder-window',
    { 'is-maximized': maximized, 'is-minimized': minimized },
  ]}
  data-window-id="card-builder"
  style:z-index={zIndex}
  role="dialog"
  aria-labelledby="cb-app-title"
  tabindex="-1"
  onpointerdown={onFocus}
>
  <header class={['title-bar', { 'is-inactive': !focused }]}>
    <div class="title-left">
      <canvas
        {@attach drawCardBuilderIcon}
        class="title-icon"
        width="16"
        height="16"
        aria-hidden="true"
      ></canvas>
      <span id="cb-app-title" class="title-text">{m.cb_app_title()}</span>
    </div>

    <div class="title-controls">
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_minimize()}
        onclick={onMinimize}
      >
        _
      </button>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={maximized ? m.win_restore() : m.win_maximize()}
        onclick={onToggleMaximize}
      >
        {maximized ? '❐' : '□'}
      </button>
      <button
        type="button"
        class="win-ctrl-btn"
        aria-label={m.win_close()}
        onclick={onClose}
      >
        ×
      </button>
    </div>
  </header>

  <div class="cb-workspace">
    <div class="cb-mobile-notice" role="status">
      {m.cb_mobile_notice()}
    </div>

    <div class="cb-toolbar">
      <div class="cb-toolbar-left">
        <label class="cb-deck-label" for="cb-deck-name">
          {m.cb_deck_name_label()}
        </label>
        <input
          id="cb-deck-name"
          type="text"
          class="cb-text-input cb-deck-name-input"
          maxlength="40"
          placeholder={m.cb_deck_name_placeholder()}
          bind:value={deckTitle}
        />
        <span class="cb-count-badge">
          {m.cb_custom_counter({ count: String(customCount) })}
        </span>
      </div>

      <div class="cb-toolbar-right">
        <label class="win2k-btn file-label-btn">
          <span>{m.cb_import_png()}</span>
          <input
            type="file"
            class="hidden-file-input"
            accept=".png,.jpg,.jpeg,.webp"
            onchange={handleImportDeckPng}
          />
        </label>
        <button
          type="button"
          class="win2k-btn"
          disabled={customCount === 0}
          onclick={handleResetAllCards}
        >
          {m.cb_reset_all()}
        </button>
        <button
          type="button"
          class="win2k-btn is-default"
          data-cb-export-btn
          disabled={isExporting}
          onclick={handleExportPreview}
        >
          {m.cb_export_preview()}
        </button>
      </div>
    </div>

    <div class="cb-info-strip">
      <div class="cb-info-lines">
        {#if showHelp}
          <p>{m.cb_guide_how()}</p>
          <p>{m.cb_guide_share()}</p>
        {:else}
          <p>{m.cb_guide_share()}</p>
        {/if}
      </div>
      <button
        type="button"
        class="win2k-btn cb-info-toggle"
        onclick={() => {
          showHelp = !showHelp;
        }}
      >
        {showHelp ? m.cb_help_toggle_hide() : m.cb_help_toggle_show()}
      </button>
    </div>

    <div class="cb-main-split">
      <div class="cb-grid-pane">
        {#each slotRows as row (row.key)}
          <div class="cb-suit-row">
            <div class="cb-suit-label">{row.label}</div>
            <div class="cb-cards-row">
              {#each row.slots as slot (slot.id)}
                {@const isCustomized = deckRevision >= 0 && store.isCustomized(slot.id)}
                <button
                  type="button"
                  data-cb-slot={slot.id}
                  class={[
                    'cb-thumb-btn',
                    {
                      'is-selected': selectedSlotId === slot.id,
                      'is-customized': isCustomized,
                    },
                  ]}
                  title={formatSlotLabel(slot)}
                  aria-label={formatSlotLabel(slot)}
                  aria-pressed={selectedSlotId === slot.id}
                  onclick={() => selectSlot(slot.id)}
                >
                  <canvas
                    {@attach paintThumb(slot.id, deckRevision)}
                    class="cb-thumb-canvas"
                    width={DECK_CARD_W}
                    height={DECK_CARD_H}
                  ></canvas>
                </button>
              {/each}
            </div>
          </div>
        {/each}
      </div>

      <aside class="cb-editor-pane">
        <div class="cb-editor-header">
          <button
            type="button"
            class="win2k-btn cb-nav-btn"
            aria-label={m.cb_prev_card()}
            title={m.cb_prev_card()}
            onclick={() => stepSlot(-1)}
          >
            ◀
          </button>
          <span class="cb-slot-title" title={selectedSlotLabel}>
            {selectedSlotLabel}
          </span>
          <button
            type="button"
            class="win2k-btn cb-nav-btn"
            aria-label={m.cb_next_card()}
            title={m.cb_next_card()}
            onclick={() => stepSlot(1)}
          >
            ▶
          </button>
        </div>

        <div class="cb-stage-row">
          <div
            class={['cb-crop-dropzone', { 'is-drag-over': isDragOverDropZone }]}
            role="region"
            aria-label={selectedSlotLabel}
            ondragover={handleDropZoneOver}
            ondragleave={handleDropZoneLeave}
            ondrop={handleDropZoneDrop}
          >
            <canvas
              {@attach attachPreviewCanvas}
              class="cb-crop-canvas"
              width={DECK_CARD_W * 3}
              height={DECK_CARD_H * 3}
            ></canvas>
            {#if isDragOverDropZone}
              <div class="cb-drop-badge">{m.cb_drop_card_hint()}</div>
            {/if}
          </div>

          <div class="cb-stage-side">
            <div class="cb-actual-box">
              <span class="cb-actual-label">{m.cb_actual_size_label()}</span>
              <canvas
                {@attach attachActualSizeCanvas}
                class="cb-actual-canvas"
                width={DECK_CARD_W}
                height={DECK_CARD_H}
              ></canvas>
            </div>

            <div class="cb-style-actions">
              <button
                type="button"
                class="win2k-btn cb-style-btn"
                data-cb-copy-style
                disabled={!activeHasCustom}
                title={m.cb_copy_style_title()}
                onclick={handleCopyStyle}
              >
                {m.cb_copy_style_btn()}
              </button>
              <button
                type="button"
                class="win2k-btn cb-style-btn"
                data-cb-paste-style
                disabled={copiedStyleSourceCode === null}
                title={
                  copiedStyleSourceCode !== null
                    ? m.cb_paste_style_title_from({ code: copiedStyleSourceCode })
                    : m.cb_paste_style_title_empty()
                }
                onclick={handlePasteStyle}
              >
                {m.cb_paste_style_btn()}
              </button>
              {#if copiedStyleSourceCode !== null}
                <span class="cb-style-badge" data-cb-copied-badge>
                  {m.cb_copied_style_badge({ code: copiedStyleSourceCode })}
                </span>
              {/if}
            </div>
          </div>
        </div>

        <p class="cb-crop-hint">{m.cb_crop_hint()}</p>

        <div class="cb-control-row">
          <label for="cb-zoom-range">{m.cb_zoom_label()}</label>
          <input
            id="cb-zoom-range"
            type="range"
            class="cb-zoom-slider"
            min="1"
            max="4"
            step="0.05"
            value={activeZoom}
            disabled={!activeHasCustom}
            oninput={handleZoomInput}
            onchange={handleZoomCommit}
          />
          <span class="cb-zoom-value">{Math.round(activeZoom * 100)}%</span>
          <button
            type="button"
            class="win2k-btn"
            style="min-width: auto; height: 21px; padding: 0 7px;"
            disabled={!activeHasCustom}
            onclick={handleResetCrop}
          >
            {m.cb_reset_crop()}
          </button>
        </div>

        <div class="cb-mode-row">
          <span>{m.cb_mode_label()}</span>
          <label class="check-row">
            <input
              type="radio"
              name="cbFrameMode"
              value="framed"
              checked={activeMode === 'framed'}
              disabled={!activeHasCustom}
              onchange={() => handleModeChange('framed')}
            />
            <span>{m.cb_mode_framed()}</span>
          </label>
          <label class="check-row">
            <input
              type="radio"
              name="cbFrameMode"
              value="full"
              checked={activeMode === 'full'}
              disabled={!activeHasCustom}
              onchange={() => handleModeChange('full')}
            />
            <span>{m.cb_mode_full()}</span>
          </label>
        </div>

        <div class="cb-actions-row">
          <button
            type="button"
            class="win2k-btn"
            onclick={handlePasteButton}
          >
            {m.cb_paste_btn()}
          </button>
          <label class="win2k-btn file-label-btn">
            <span>{m.cb_upload_btn()}</span>
            <input
              type="file"
              class="hidden-file-input"
              data-cb-card-file
              accept="image/*"
              onchange={handleCardFileInput}
            />
          </label>
          <button
            type="button"
            class="win2k-btn"
            disabled={!activeHasCustom}
            onclick={handleResetSelectedCard}
          >
            {m.cb_reset_card_btn()}
          </button>
        </div>

        {#if selectedSlot.kind === 'back'}
          <div class="cb-actions-row">
            <button
              type="button"
              class="win2k-btn"
              data-cb-apply-all-backs
              disabled={!activeHasCustom}
              onclick={handleApplyToAllBacks}
            >
              {m.cb_apply_all_backs()}
            </button>
          </div>
        {/if}

        <form
          class="cb-url-row"
          onsubmit={(e) => {
            e.preventDefault();
            void handleLoadUrl();
          }}
        >
          <input
            type="url"
            class="cb-text-input cb-url-input"
            placeholder={m.cb_url_placeholder()}
            bind:value={urlInput}
          />
          <button type="submit" class="win2k-btn">
            {m.cb_url_load_btn()}
          </button>
        </form>

        {#if statusNotice}
          <div
            class={['cb-status-box', { 'is-error': statusNotice.isError }]}
            role="status"
          >
            {statusNotice.text}
          </div>
        {/if}
      </aside>
    </div>
  </div>
</div>

{#if !minimized && exportPreview}
  <div class="dialog-backdrop">
    <div
      class="dialog-window cb-preview-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cb-preview-title"
    >
      <div class="dialog-title">
        <span id="cb-preview-title">{m.cb_preview_title()}</span>
        <button
          type="button"
          class="win-ctrl-btn"
          aria-label={m.win_close()}
          onclick={closeExportPreview}
        >
          ×
        </button>
      </div>

      <div class="dialog-body cb-preview-body">
        <div class="cb-preview-stage">
          <img
            src={exportPreview.url}
            alt={exportPreview.filename}
            class="cb-preview-img"
            width="1011"
            height="636"
          />
        </div>

        <p class="cb-preview-hint">{m.cb_preview_hint()}</p>

        {#if previewNotice}
          <div
            class={['cb-status-box', { 'is-error': previewNotice.isError }]}
            role="status"
          >
            {previewNotice.text}
          </div>
        {/if}

        <div class="dialog-actions cb-preview-actions">
          <button
            type="button"
            class="win2k-btn is-default"
            data-cb-download-png
            onclick={handleDownloadExport}
          >
            {m.cb_preview_download()}
          </button>
          <button
            type="button"
            class="win2k-btn"
            data-cb-copy-png
            onclick={handleCopyExportPng}
          >
            {m.cb_preview_copy()}
          </button>
          <button
            type="button"
            class="win2k-btn"
            onclick={closeExportPreview}
          >
            {m.btn_close()}
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}
