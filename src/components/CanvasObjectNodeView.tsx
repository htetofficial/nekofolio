import React, { useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  Layers,
  Move,
  RotateCcw,
  RotateCw,
  Trash2,
  WrapText,
} from "lucide-react";

export type WrapTextMode =
  | "inline"
  | "square-left"
  | "square-right"
  | "tight-left"
  | "tight-right"
  | "top-bottom"
  | "behind"
  | "front";

const WRAP_OPTIONS: { id: WrapTextMode; label: string; short: string }[] = [
  { id: "inline", label: "In Line with Text", short: "Inline" },
  { id: "square-left", label: "Square (Float Left)", short: "Square L" },
  { id: "square-right", label: "Square (Float Right)", short: "Square R" },
  { id: "tight-left", label: "Tight Contour (Left)", short: "Tight L" },
  { id: "tight-right", label: "Tight Contour (Right)", short: "Tight R" },
  { id: "top-bottom", label: "Top & Bottom (Block)", short: "Top/Bot" },
  { id: "behind", label: "Behind Text", short: "Behind" },
  { id: "front", label: "In Front of Text (Free Move)", short: "In Front" },
];

type ResizeDir = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

function parsePxFromStyle(styleStr: string | null | undefined, prop: "width" | "height"): number | null {
  if (!styleStr) return null;
  const m = new RegExp(`${prop}\\s*:\\s*(\\d+(?:\\.\\d+)?)px`, "i").exec(styleStr);
  return m ? Math.round(Number(m[1])) : null;
}

export function CanvasObjectNodeView({
  node,
  selected,
  updateAttributes,
  deleteNode,
  editor,
  getPos,
}: NodeViewProps) {
  const attrs = node.attrs as {
    src?: string;
    alt?: string;
    title?: string;
    style?: string | null;
    "data-rotate"?: number;
    "data-wrap"?: string | null;
    "data-wrap-margin"?: number | null;
    "data-border"?: string | null;
    "data-opacity"?: string | number | null;
    "data-x"?: number | null;
    "data-y"?: number | null;
    "data-w"?: number | null;
    "data-h"?: number | null;
    "data-align"?: "left" | "center" | "right" | null;
  };

  const imgRef = useRef<HTMLImageElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const [showWrapMenu, setShowWrapMenu] = useState(false);
  const [liveDrag, setLiveDrag] = useState<{
    kind: "move" | "resize" | "rotate";
    x: number;
    y: number;
    w: number | null;
    h: number | null;
    rotate: number;
    snapCenterX: boolean;
  } | null>(null);

  const wrapMode = (attrs["data-wrap"] || "top-bottom") as WrapTextMode;
  const wrapMargin = Number(attrs["data-wrap-margin"] ?? 14);
  const borderMode = attrs["data-border"] || "none";
  const alignMode = attrs["data-align"] || "center";
  const baseOpacity = attrs["data-opacity"] != null ? Number(attrs["data-opacity"]) : 1;

  const curX = liveDrag ? liveDrag.x : Number(attrs["data-x"] ?? 0);
  const curY = liveDrag ? liveDrag.y : Number(attrs["data-y"] ?? 0);
  const curRotate = liveDrag ? liveDrag.rotate : Number(attrs["data-rotate"] ?? 0);
  const curW =
    liveDrag?.w ??
    (attrs["data-w"] != null ? Number(attrs["data-w"]) : parsePxFromStyle(attrs.style, "width"));
  const curH =
    liveDrag?.h ??
    (attrs["data-h"] != null ? Number(attrs["data-h"]) : parsePxFromStyle(attrs.style, "height"));

  const isEditable = editor?.isEditable !== false;

  // --- Pointer-based Smooth Free Drag Move (Mouse + iPad Touch / Apple Pencil) ---
  const handleStartMove = (e: React.PointerEvent) => {
    if (!isEditable) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const initX = Number(attrs["data-x"] ?? 0);
    const initY = Number(attrs["data-y"] ?? 0);
    const initW = curW;
    const initH = curH;
    const initRot = Number(attrs["data-rotate"] ?? 0);

    // Select node in TipTap on drag start
    if (typeof getPos === "function") {
      const p = getPos();
      if (typeof p === "number") editor.commands.setNodeSelection(p);
    }

    let latestX = initX;
    let latestY = initY;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      let nextX = Math.round(initX + dx);
      let nextY = Math.round(initY + dy);

      // Magnetic center snap when within 10px of horizontal center (0)
      let snapCenterX = false;
      if (Math.abs(nextX) <= 10 && !ev.altKey) {
        nextX = 0;
        snapCenterX = true;
      } else if (ev.shiftKey) {
        // Shift locks to 12px magnetic grid
        nextX = Math.round(nextX / 12) * 12;
        nextY = Math.round(nextY / 12) * 12;
      }

      latestX = Math.max(-420, Math.min(420, nextX));
      latestY = Math.max(-320, Math.min(480, nextY));
      setLiveDrag({
        kind: "move",
        x: latestX,
        y: latestY,
        w: initW,
        h: initH,
        rotate: initRot,
        snapCenterX,
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setLiveDrag(null);
      updateAttributes({
        "data-x": latestX,
        "data-y": latestY,
      });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // --- 8-Handle Interactive Resizing ---
  const handleStartResize = (dir: ResizeDir) => (e: React.PointerEvent) => {
    if (!isEditable) return;
    e.preventDefault();
    e.stopPropagation();

    const imgEl = imgRef.current;
    const rect = imgEl?.getBoundingClientRect();
    const startW = curW ?? Math.round(rect?.width || 240);
    const startH = curH ?? Math.round(rect?.height || 160);
    const aspect = startW / Math.max(20, startH);
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const initX = Number(attrs["data-x"] ?? 0);
    const initY = Number(attrs["data-y"] ?? 0);
    const initRot = Number(attrs["data-rotate"] ?? 0);

    let latestW = startW;
    let latestH: number | null = curH;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      let nextW = startW;
      let nextH = startH;

      if (dir.includes("e")) nextW = startW + dx;
      if (dir.includes("w")) nextW = startW - dx;
      if (dir.includes("s")) nextH = startH + dy;
      if (dir.includes("n")) nextH = startH - dy;

      const isCorner = dir.length === 2;
      if (isCorner && !ev.altKey) {
        // Preserve natural aspect ratio cleanly on corner drags
        nextH = Math.round(nextW / aspect);
      }

      latestW = Math.max(48, Math.min(920, Math.round(nextW)));
      latestH = dir === "e" || dir === "w" ? null : Math.max(36, Math.min(920, Math.round(nextH)));

      setLiveDrag({
        kind: "resize",
        x: initX,
        y: initY,
        w: latestW,
        h: latestH,
        rotate: initRot,
        snapCenterX: false,
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setLiveDrag(null);
      updateAttributes({
        "data-w": latestW,
        "data-h": latestH,
        style: latestH
          ? `width:${latestW}px;height:${latestH}px`
          : `width:${latestW}px;height:auto`,
      });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // --- Smooth Circular Rotation Handle ---
  const handleStartRotate = (e: React.PointerEvent) => {
    if (!isEditable) return;
    e.preventDefault();
    e.stopPropagation();

    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const initX = Number(attrs["data-x"] ?? 0);
    const initY = Number(attrs["data-y"] ?? 0);
    let latestDeg = Number(attrs["data-rotate"] ?? 0);

    const onMove = (ev: PointerEvent) => {
      const rad = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let deg = Math.round((rad * 180) / Math.PI + 90);
      if (deg < 0) deg += 360;
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      // Snap softly to cardinal angles (0, 90, 180, 270)
      for (const snap of [0, 90, 180, 270, 360]) {
        if (Math.abs(deg - snap) <= 4) {
          deg = snap % 360;
          break;
        }
      }
      latestDeg = deg;
      setLiveDrag({
        kind: "rotate",
        x: initX,
        y: initY,
        w: curW,
        h: curH,
        rotate: latestDeg,
        snapCenterX: false,
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setLiveDrag(null);
      updateAttributes({ "data-rotate": latestDeg });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const applyWrap = (mode: WrapTextMode) => {
    updateAttributes({
      "data-wrap": mode,
      ...(mode === "behind" && baseOpacity >= 0.95 ? { "data-opacity": "0.38" } : {}),
      ...(mode !== "behind" && baseOpacity < 0.45 ? { "data-opacity": "1" } : {}),
    });
    setShowWrapMenu(false);
  };

  const handleDuplicate = () => {
    if (typeof getPos !== "function") return;
    const pos = getPos();
    if (typeof pos !== "number") return;
    const cloneAttrs = {
      ...attrs,
      "data-x": Number(attrs["data-x"] ?? 0) + 22,
      "data-y": Number(attrs["data-y"] ?? 0) + 22,
    };
    editor
      .chain()
      .focus()
      .insertContentAt(pos + node.nodeSize, {
        type: node.type.name,
        attrs: cloneAttrs,
      })
      .run();
  };

  // Compute outer wrapper layout style honoring Wrap Text mode + Free X/Y Offset
  const wrapperStyle: React.CSSProperties = {
    ["--obj-wrap-margin" as string]: `${wrapMargin}px`,
    transform:
      curX !== 0 || curY !== 0 ? `translate3d(${curX}px, ${curY}px, 0)` : undefined,
    zIndex:
      wrapMode === "front"
        ? 30
        : wrapMode === "behind"
        ? 0
        : selected || liveDrag
        ? 24
        : 2,
  };

  const imgStyle: React.CSSProperties = {
    width: curW ? `${curW}px` : undefined,
    height: curH ? `${curH}px` : "auto",
    maxWidth: "100%",
    transform: curRotate ? `rotate(${curRotate}deg)` : undefined,
    opacity: baseOpacity,
  };

  const wrapperClass = [
    "canvas-obj-wrap",
    `wrap-${wrapMode}`,
    wrapMode === "top-bottom" || wrapMode === "front" || wrapMode === "behind"
      ? `align-${alignMode}`
      : "",
    borderMode && borderMode !== "none" ? `border-${borderMode}` : "",
    selected ? "is-selected" : "",
    liveDrag ? "is-dragging" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <NodeViewWrapper
      as={wrapMode === "inline" ? "span" : "div"}
      className={wrapperClass}
      style={wrapperStyle}
      data-wrap={wrapMode}
    >
      {/* Magnetic Vertical Center Guide when snapping */}
      {liveDrag?.snapCenterX && (
        <div className="canvas-snap-guide-v" aria-hidden="true" />
      )}

      {/* Floating Object Control Bar (visible when selected) */}
      {selected && isEditable && (
        <div
          className="canvas-obj-toolbar"
          contentEditable={false}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="cot-btn cot-drag-grip"
            onPointerDown={handleStartMove}
            title="Drag to move freely anywhere on the page (Hold Shift for grid snap)"
          >
            <Move size={12} /> Move
          </button>

          <div className="cot-wrap-holder">
            <button
              type="button"
              className={`cot-btn ${showWrapMenu ? "active" : ""}`}
              onClick={() => setShowWrapMenu((v) => !v)}
              title="Wrap Text Mode (In Line, Square, Tight, Top/Bottom, Behind, In Front)"
            >
              <WrapText size={12} />{" "}
              {WRAP_OPTIONS.find((w) => w.id === wrapMode)?.short || "Wrap"} ▾
            </button>
            {showWrapMenu && (
              <div className="cot-wrap-dropdown" role="menu">
                <div className="cot-wrap-title">Wrap Text Around Object</div>
                {WRAP_OPTIONS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className={`cot-wrap-opt ${wrapMode === w.id ? "active" : ""}`}
                    onClick={() => applyWrap(w.id)}
                  >
                    {w.label}
                  </button>
                ))}
                <label className="cot-wrap-margin">
                  <span>Text Distance ({wrapMargin}px)</span>
                  <input
                    type="range"
                    min={0}
                    max={36}
                    step={2}
                    value={wrapMargin}
                    onChange={(e) =>
                      updateAttributes({ "data-wrap-margin": Number(e.target.value) })
                    }
                  />
                </label>
              </div>
            )}
          </div>

          <span className="cot-sep" />
          <button
            type="button"
            className={`cot-icon ${alignMode === "left" ? "active" : ""}`}
            onClick={() => updateAttributes({ "data-align": "left", "data-x": 0 })}
            title="Align Left"
          >
            <AlignLeft size={12} />
          </button>
          <button
            type="button"
            className={`cot-icon ${alignMode === "center" ? "active" : ""}`}
            onClick={() => updateAttributes({ "data-align": "center", "data-x": 0 })}
            title="Align Center"
          >
            <AlignCenter size={12} />
          </button>
          <button
            type="button"
            className={`cot-icon ${alignMode === "right" ? "active" : ""}`}
            onClick={() => updateAttributes({ "data-align": "right", "data-x": 0 })}
            title="Align Right"
          >
            <AlignRight size={12} />
          </button>

          <span className="cot-sep" />
          <button
            type="button"
            className="cot-icon"
            onClick={() => updateAttributes({ "data-rotate": (curRotate + 90) % 360 })}
            title="Rotate 90°"
          >
            <RotateCw size={12} />
          </button>
          <button
            type="button"
            className={`cot-icon ${wrapMode === "front" ? "active" : ""}`}
            onClick={() => applyWrap(wrapMode === "front" ? "behind" : "front")}
            title={
              wrapMode === "front"
                ? "Currently In Front — Click to Send Behind Text"
                : "Bring In Front of Text"
            }
          >
            <Layers size={12} />
          </button>
          {(curX !== 0 || curY !== 0 || curRotate !== 0) && (
            <button
              type="button"
              className="cot-icon"
              onClick={() =>
                updateAttributes({ "data-x": 0, "data-y": 0, "data-rotate": 0 })
              }
              title="Reset Position & Rotation"
            >
              <RotateCcw size={12} />
            </button>
          )}
          <button
            type="button"
            className="cot-icon"
            onClick={handleDuplicate}
            title="Duplicate Object"
          >
            <Copy size={12} />
          </button>
          <button
            type="button"
            className="cot-icon danger"
            onClick={() => deleteNode()}
            title="Delete Object"
          >
            <Trash2 size={12} />
          </button>
        </div>
      )}

      {/* Main Interactive Frame */}
      <div
        ref={boxRef}
        className="canvas-obj-box"
        onPointerDown={selected ? handleStartMove : undefined}
      >
        <img
          ref={imgRef}
          src={attrs.src || ""}
          alt={attrs.alt || ""}
          title={attrs.title || undefined}
          style={imgStyle}
          draggable={false}
          className="canvas-obj-img"
        />

        {/* Selection Bounding Box + 8 Resize Handles + Top Rotate Handle */}
        {selected && isEditable && (
          <div className="canvas-obj-handles" contentEditable={false}>
            <div className="canvas-rot-stem" />
            <button
              type="button"
              className="canvas-rot-knob"
              onPointerDown={handleStartRotate}
              title={`Drag to rotate (${curRotate}° · Hold Shift for 15° snap)`}
              aria-label="Rotate object"
            >
              ↻
            </button>
            {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as ResizeDir[]).map((dir) => (
              <span
                key={dir}
                className={`canvas-rh rh-${dir}`}
                onPointerDown={handleStartResize(dir)}
                title="Drag to resize (Alt for free stretch)"
              />
            ))}
          </div>
        )}

        {/* Live Telemetry Readout Pill while Moving / Resizing / Rotating */}
        {liveDrag && (
          <div className="canvas-live-hud" contentEditable={false}>
            {liveDrag.kind === "move"
              ? `X ${liveDrag.x}px · Y ${liveDrag.y}px${liveDrag.snapCenterX ? " · ✦ Center" : ""}`
              : liveDrag.kind === "resize"
              ? `${liveDrag.w ?? "auto"} × ${liveDrag.h ?? "auto"} px`
              : `${liveDrag.rotate}°`}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
