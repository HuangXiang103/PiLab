import {icon} from './ui.js';
import {propTypes} from './world.js';

const graphics={
  cone:'<path fill="#ff7a30" d="M3 21v-3h18v3zM6 18l5-16h2l5 16z"/><path fill="#fff" d="M9 9h6l1 3H8z"/>',
  crate:'<path fill="#cd8849" d="m2 7 10-5 10 5v11l-10 5-10-5z"/><path fill="#efb566" d="m2 7 10-5 10 5-10 5z"/><path fill="#935525" d="M12 12 22 7v11l-10 5z"/><path fill="#ffe8ad" d="m6 5 3-1.5 10 5V13l-3 1.5V10z"/>',
  wall:'<path fill="#354657" d="M1 6h22v11H1zM4 17h3v4H4zm13 0h3v4h-3z"/><path fill="#ffb632" d="M2 14l3-5h3l-3 5zm6 0 3-5h3l-3 5zm6 0 3-5h3l-3 5z"/>',
  target:'<path fill="#485566" d="M11 14h2v6h5v2H6v-2h5z"/><rect x="4" y="1" width="16" height="16" rx="2" fill="#fff" stroke="#c7d1e0"/><circle cx="12" cy="9" r="6" fill="#ec3747"/>',
  pallet:'<path fill="#a76a38" d="M1 10h22v7H1z"/><path fill="#e1ac70" d="M1 10 7 4h11l5 6zM1 16h22v2H1z"/><path fill="#5e3a1c" d="M4 12h6v3H4zm10 0h6v3h-6z"/><path stroke="#ac7643" d="m11 4-2 6m5-6 2 6"/>',
  drum:'<path fill="#3868b0" d="M5 4h14v16a7 2 0 0 1-14 0z"/><ellipse cx="12" cy="4" rx="7" ry="2.3" fill="#729ce0"/><path fill="#fff" d="M5 10h14v4H5z"/><path stroke="#285289" stroke-width="2" d="M4 8h16M4 16h16"/>',
  rack:'<path fill="#d09551" d="M5 7h6v5H5zm8 9h6v5h-6z"/><path stroke="#ee8933" stroke-width="2" d="M2 4h20M2 12h20M2 20h20"/><path stroke="#28559a" stroke-width="2" d="M3 1v22M21 1v22"/>',
  post:'<path fill="#ffc12c" d="M9 2h6v18H9z"/><path fill="#323f54" d="M9 3h6v3H9zm0 6h6v3H9zm0 6h6v3H9zm-3 5h12v2H6z"/>'
};
const tool=(name,img,label)=>`<button data-el="${name}" title="${label}" aria-label="${label}">${icon(img)}</button>`;
export const fieldPanel=`<aside class="sim-side field-tools" data-el="field" hidden>
  <div class="field-heading"><div class="sim-row"><strong>布置场地</strong><output data-el="position">X —　 Y —</output></div>
    <p data-el="fieldTip" role="status"></p></div>
  <div class="field-content">
    <div class="sim-row"><strong>实验物件</strong><span>0.1 m · 90°</span></div>
    <div class="field-palette">${Object.entries(propTypes).map(([k,[n]])=>
      `<button data-prop-kind="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${graphics[k]}</svg>${n}</button>`).join('')}</div>
    <div class="field-actions">
      <button data-prop-kind="move">${icon('move')}移动</button>
      <button data-el="turn" title="旋转 90° (R)">${icon('rotate')}<span data-el="turnValue">0°</span></button>
      <button data-prop-kind="remove">${icon('trash')}移除</button>
    </div>
    <div class="field-actions">
      ${tool('unplace','undo','撤销 (Ctrl+Z)')}${tool('replaceProp','redo','重做 (Ctrl+Y)')}
      <button data-el="clear">清空自建</button>
    </div>
    <div class="field-manual">
      <strong>精确放置</strong>
      <form data-el="coordinates">
        <label>X<input type="number" step=".01" min="-5.95" max="5.95" value="1.5" required data-el="forward" aria-label="前方坐标 X"></label>
        <label>Y<input type="number" step=".01" min="-5.95" max="5.95" value="0" required data-el="left" aria-label="左侧坐标 Y"></label>
        <button type="submit" class="ws-outline" data-el="put">放置</button>
      </form>
      <p>ROS 坐标，单位米。X 向前，Y 向左。</p>
    </div>
    <div class="field-actions field-share">
      <button data-el="loadField">${icon('import')}导入场地</button>
      <button data-el="saveField">${icon('export')}导出场地</button>
      <input data-el="fieldFile" type="file" accept=".json" hidden>
    </div>
    <p>场地随项目保存。导入场地可用撤销还原。</p>
  </div>
  <div class="field-footer"><button class="ws-primary" data-el="finish">${icon('ok')}完成布置</button></div>
</aside>`;
