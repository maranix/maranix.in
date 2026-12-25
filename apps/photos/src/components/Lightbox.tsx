import { createEffect, createSignal, onCleanup, onSettled, Show } from "solid-js";
import {
  formatPhotoDate,
  getFullUrl,
  getPhotoAlt,
  getPreviewUrl,
  type PhotoItem,
} from "../data/photos";

interface LightboxProps {
  photo: PhotoItem | null;
  index: number;
  total: number;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCopyLink: (photoId: string) => void;
}

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  const initialDisplay = getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition =
    initialDisplay === "block" && getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay();
}

async function closeTopLayer(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise<void>((r) => window.setTimeout(r, 400)),
      ]);
    }
    if (!dialog.hasAttribute("data-closing")) return;
    dialog.removeAttribute("data-closing");
  }
  if (dialog.open) dialog.close();
}

export function Lightbox(props: LightboxProps) {
  let dialogRef: HTMLDialogElement | undefined;
  const [loadedFullId, setLoadedFullId] = createSignal<string | null>(null);

  createEffect(
    () => props.photo,
    (photo) => {
      setLoadedFullId(null);

      if (dialogRef) {
        if (photo && !dialogRef.open) {
          dialogRef.removeAttribute("data-closing");
          dialogRef.showModal();
        } else if (!photo && dialogRef.open) {
          void closeTopLayer(dialogRef);
        }
      }

      if (!photo) return;

      let cancelled = false;
      const preloader = new Image();
      preloader.onload = () => {
        if (!cancelled) setLoadedFullId(photo.id);
      };
      preloader.src = getFullUrl(photo.src);

      onCleanup(() => {
        cancelled = true;
      });
    },
  );

  onSettled(() => {
    const dlg = dialogRef;
    if (!dlg) return;

    const handleCancel = (e: Event) => {
      e.preventDefault();
      void closeTopLayer(dlg);
    };

    const handleClose = () => {
      dlg.removeAttribute("data-closing");
      dlg.returnValue = "";
      if (props.photo) props.onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!props.photo) return;
      if (e.key === "ArrowLeft" && props.hasPrev) {
        e.preventDefault();
        props.onPrev();
      } else if (e.key === "ArrowRight" && props.hasNext) {
        e.preventDefault();
        props.onNext();
      }
    };

    dlg.addEventListener("cancel", handleCancel);
    dlg.addEventListener("close", handleClose);
    dlg.addEventListener("keydown", handleKeyDown);

    // Fallback light dismiss for browsers without <dialog closedby="any"> (e.g. Safari)
    let cleanOutside: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dlg.getBoundingClientRect();
        return (
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) {
          void closeTopLayer(dlg);
        }
      };
      dlg.addEventListener("pointerdown", onDown);
      dlg.addEventListener("pointerup", onUp);
      cleanOutside = () => {
        dlg.removeEventListener("pointerdown", onDown);
        dlg.removeEventListener("pointerup", onUp);
      };
    }

    // If URL loaded directly with ?photo=..., ensure the modal opens after ref attaches.
    if (props.photo && !dlg.open) {
      dlg.showModal();
    }

    return () => {
      dlg.removeEventListener("cancel", handleCancel);
      dlg.removeEventListener("close", handleClose);
      dlg.removeEventListener("keydown", handleKeyDown);
      cleanOutside?.();
    };
  });

  const frameCounter = () => {
    const pad = props.total >= 10 ? 2 : 1;
    const current = String(props.index + 1).padStart(pad, "0");
    const total = String(props.total).padStart(pad, "0");
    return `${current} / ${total}`;
  };

  return (
    <dialog
      ref={(el) => {
        dialogRef = el;
      }}
      id="photo-lightbox"
      class="lb-dialog"
      {...({ closedby: "any" } as Record<string, string>)}
      aria-label="Photo lightbox"
    >
      <Show when={props.photo}>
        {(photo) => (
          <div class="lb-inner">
            <div class="lb-top">
              <div class="lb-top-meta">
                <span class="lb-index">{frameCounter()}</span>
                <span>{formatPhotoDate(photo().capturedAt)}</span>
              </div>

              <div class="lb-top-actions">
                <button
                  type="button"
                  class="lb-control"
                  onClick={() => props.onCopyLink(photo().id)}
                >
                  Copy link
                </button>
                <button
                  type="button"
                  class="lb-control"
                  aria-label="Close lightbox"
                  autofocus
                  onClick={() => {
                    if (dialogRef) void closeTopLayer(dialogRef);
                  }}
                >
                  Close
                </button>
              </div>
            </div>

            <div class="lb-stage">
              <button
                type="button"
                class="lb-arrow"
                disabled={!props.hasPrev}
                aria-label="Previous photograph"
                onClick={props.onPrev}
              >
                ←
              </button>

              <figure class="lb-figure">
                <img
                  src={
                    loadedFullId() === photo().id
                      ? getFullUrl(photo().src)
                      : getPreviewUrl(photo().src, 1200)
                  }
                  alt={getPhotoAlt(photo())}
                  decoding="async"
                />
              </figure>

              <button
                type="button"
                class="lb-arrow"
                disabled={!props.hasNext}
                aria-label="Next photograph"
                onClick={props.onNext}
              >
                →
              </button>
            </div>

            <div class="lb-foot">
              <div class="lb-meta">
                <Show when={photo().settings}>
                  <span class="lb-meta-strong">{photo().settings}</span>
                </Show>
                <Show when={photo().location}>
                  <span>{photo().location}</span>
                </Show>
                <span>{photo().camera}</span>
              </div>
              <Show when={photo().lens}>
                <span class="lb-lens">{photo().lens}</span>
              </Show>
            </div>
          </div>
        )}
      </Show>
    </dialog>
  );
}
