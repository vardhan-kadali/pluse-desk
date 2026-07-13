import React from 'react';
import { Keyboard, Activity, RefreshCw, AlertTriangle } from 'lucide-react';

export default function KeystrokeVisualizer({ trackingData }) {
  const { frustration_index, trust_index, metrics } = trackingData;
  const { backspace_ratio = 0, typing_burst_delta = 0, send_pause_score = 0, punctuation_intensity = 0 } = metrics || {};

  // Compute component weights for visualizer
  const backspaceWeight = Math.round(backspace_ratio * 20);
  const burstWeight = Math.round(typing_burst_delta * 20);
  const pauseWeight = Math.round(send_pause_score * 15);
  const punctuationWeight = Math.round(punctuation_intensity * 15);
  // Rest is estimated sentiment (defaulting to middle value if no text is present)
  const sentimentWeight = Math.max(0, frustration_index - (backspaceWeight + burstWeight + pauseWeight + punctuationWeight));

  return (
    <div className="telemetry-panel glass">
      <div className="panel-header">
        <Activity size={16} className="pulse-icon text-glow-blue" />
        <h3>Live Keystroke Telemetry</h3>
      </div>
      
      <div className="telemetry-grid">
        <div className="metric-box">
          <span className="metric-label">Key Delay Variance (Burst)</span>
          <div className="metric-bar-bg">
            <div 
              className="metric-bar-fill burst-fill" 
              style={{ width: `${typing_burst_delta * 100}%` }}
            />
          </div>
          <span className="metric-val">{Math.round(typing_burst_delta * 100)}% (Erratic)</span>
        </div>

        <div className="metric-box">
          <span className="metric-label">Backspace Deletion Rate</span>
          <div className="metric-bar-bg">
            <div 
              className="metric-bar-fill backspace-fill" 
              style={{ width: `${backspace_ratio * 100}%` }}
            />
          </div>
          <span className="metric-val">{Math.round(backspace_ratio * 100)}% (Editing)</span>
        </div>

        <div className="metric-box">
          <span className="metric-label">Idle Hesitation (Pause)</span>
          <div className="metric-bar-bg">
            <div 
              className="metric-bar-fill pause-fill" 
              style={{ width: `${send_pause_score * 100}%` }}
            />
          </div>
          <span className="metric-val">{Math.round(send_pause_score * 100)}% (Staring)</span>
        </div>

        <div className="metric-box">
          <span className="metric-label">Punctuation & CAP Intensity</span>
          <div className="metric-bar-bg">
            <div 
              className="metric-bar-fill punctuation-fill" 
              style={{ width: `${punctuation_intensity * 100}%` }}
            />
          </div>
          <span className="metric-val">{Math.round(punctuation_intensity * 100)}% (Intensity)</span>
        </div>
      </div>

      <div className="formula-breakdown">
        <h4>Frustration Formula Breakdown</h4>
        <div className="formula-chips">
          <div className="formula-chip">
            <span>Backspace Ratio (x20)</span>
            <strong className="text-red">+{backspaceWeight}</strong>
          </div>
          <div className="formula-chip">
            <span>Burst Delta (x20)</span>
            <strong className="text-red">+{burstWeight}</strong>
          </div>
          <div className="formula-chip">
            <span>Send Pause (x15)</span>
            <strong className="text-red">+{pauseWeight}</strong>
          </div>
          <div className="formula-chip">
            <span>Punctuation (x15)</span>
            <strong className="text-red">+{punctuationWeight}</strong>
          </div>
          <div className="formula-chip">
            <span>Sentiment Penalty (x30)</span>
            <strong className="text-red">+{sentimentWeight}</strong>
          </div>
          <div className="formula-total">
            <span>Total Index:</span>
            <strong className={frustration_index > 60 ? 'text-glow-red' : frustration_index > 35 ? 'text-glow-yellow' : 'text-glow-green'}>
              {frustration_index}/100
            </strong>
          </div>
        </div>
      </div>
      
      {frustration_index > 60 && (
        <div className="telemetry-warning border-glow-red animate-pulse">
          <AlertTriangle size={14} className="text-red" />
          <span>Warning: High Frustration detected. Intervention thresholds active.</span>
        </div>
      )}
    </div>
  );
}
