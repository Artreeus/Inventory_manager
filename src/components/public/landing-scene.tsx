"use client";

import type { PointerEvent } from "react";
import styles from "./landing-scene.module.css";

const decks = [styles.lowerDeck, styles.middleDeck, styles.upperDeck];

export function LandingScene() {
  function aim(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const stage = event.currentTarget;
    const { left, top, width, height } = stage.getBoundingClientRect();
    const x = (event.clientX - left) / width - 0.5;
    const y = (event.clientY - top) / height - 0.5;
    stage.style.setProperty("--tilt-x", `${(-y * 16).toFixed(2)}deg`);
    stage.style.setProperty("--tilt-y", `${(x * 16).toFixed(2)}deg`);
  }

  function reset(event: PointerEvent<HTMLDivElement>) {
    const stage = event.currentTarget;
    stage.style.removeProperty("--tilt-x");
    stage.style.removeProperty("--tilt-y");
  }

  return (
    <div
      className={styles.scene}
      aria-hidden="true"
      data-landing-scene
      onPointerMove={aim}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      <div className={styles.camera}>
        <div className={styles.world}>
          <div className={styles.orbit}>
            <span className={styles.orbitNode} />
            <span className={`${styles.orbitNode} ${styles.orbitNodeAlt}`} />
          </div>
          <div className={styles.orbitInner}>
            <span className={`${styles.orbitNode} ${styles.orbitNodeCyan}`} />
          </div>
          <div className={styles.board}>
            <div className={styles.boardFront} />
            <div className={styles.boardSide} />
            <div className={styles.traces}>
              <span className={styles.trace} />
              <span className={styles.trace} />
              <span className={styles.trace} />
              <span className={styles.trace} />
            </div>
          </div>

          <div className={styles.stack}>
            {decks.map((deck, index) => (
              <div key={deck} className={`${styles.deck} ${deck}`}>
                <div className={styles.deckFront} />
                <div className={styles.deckSide} />
                <div className={styles.deckTop}>
                  {index === decks.length - 1 ? (
                    <div className={styles.core}>
                      <span className={styles.coreMark} />
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {/* Floating rotating 3D crystal cube + holographic gyro ring above the stack */}
            <div className={styles.crystalMount}>
              <div className={styles.holoRing} />
              <div className={styles.crystalCube}>
                <div className={styles.crystalHeart} />
                <div className={`${styles.crystalFace} ${styles.cFront}`} />
                <div className={`${styles.crystalFace} ${styles.cBack}`} />
                <div className={`${styles.crystalFace} ${styles.cRight}`} />
                <div className={`${styles.crystalFace} ${styles.cLeft}`} />
                <div className={`${styles.crystalFace} ${styles.cTop}`} />
                <div className={`${styles.crystalFace} ${styles.cBottom}`} />
              </div>
            </div>
          </div>

          <div className={styles.ports}>
            <span className={styles.port} />
            <span className={styles.port} />
            <span className={styles.port} />
          </div>
        </div>
      </div>
    </div>
  );
}
