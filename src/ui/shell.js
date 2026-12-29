import { go, icon, segment, sep, tinyMeter, tool, range } from './parts.js'
export function shell() {
  return `<header>
  <grow-stack row gap="0" id="brand">
    <img src="./mark.svg" width="34" height="34" alt=""><strong lang="en">Sonora</strong>
  </grow-stack>
  ${sep}
  <div id="projectBar">
   ${go('library', '<span id="title"></span>' + icon('down', 15), '工程管理', 'variant="ghost" id="project"')}
   ${go('save', icon('check', 14) + '<span>已保存</span>', '保存到本机 (⌘ / Ctrl + S)', 'variant="ghost" size="sm" id="saved" aria-label="已保存，保存到本机"')}
  </div>
  <grow-stack id="historyBtns" row gap="2">
   ${tool('undo', 'undo', '撤销 (⌘ / Ctrl + Z)', 'disabled')}
   ${tool('redo', 'redo', '重做 (⌘ / Ctrl + Shift + Z)', 'disabled')}
  </grow-stack>
  <grow-stack id="actions" row gap="6">
   ${tool('help', 'keyboard', '操作指南与快捷键', 'id="help"', 19)}
   ${tool('theme', 'moon', '切换主题', 'id="theme"', 19)}
   ${sep}
   ${go('orbit', icon('planet', 18, 'animated') + '<span>星轨</span>', '星轨作曲', 'variant="ghost" id="orbit"')}
   ${go('stage', icon('spark', 17, 'animated') + '<span>舞台</span>', '音画舞台', 'variant="secondary" id="stage"')}
   ${go('export', icon('export', 17) + '<span>导出</span>', '导出作品', 'id="export"')}
  </grow-stack>
 </header>
 <main>
  <h1 class="sr">Sonora 声场，多轨音乐工作站</h1>
  <section id="transport" aria-label="播放控制">
   <grow-stack row gap="8" id="transportKeys">
    ${tool('home', 'back', '回到起点 (Home)', '', 20)}
    ${tool('play', 'play', '播放 (空格)', 'id="play"', 22)}
    ${tool('stop', 'stop', '停止并回到开头', 'id="stop"', 18)}
    ${tool('record', 'record', '录入音符 (R)', 'id="record" aria-pressed="false"', 20)}
    ${tool('loop', 'repeat', '循环播放 (L)', 'id="loop" aria-pressed="true"', 19)}
    ${go('monitor', icon('equalizer', 17) + '<canvas id="miniScope" width="260" height="70" aria-hidden="true"></canvas>', '主输出分析仪', 'variant="ghost" id="monitor"')}
   </grow-stack>
   <div class="transport-info">
    ${go('time', '<span id="clock">00:00<span>.00</span></span><small id="position">01 · 01 · 01</small>', '跳转到指定小节', 'variant="ghost" id="time"')}
    ${sep}
    <grow-stack row gap="1" id="tempo">
     ${tool('slower', 'minus', '速度减一', '', 13)}
     ${go('tempo', '<b id="bpm"></b><small>BPM</small>', '速度与摇摆', 'variant="ghost" id="tempoSettings"')}
     ${tool('faster', 'plus', '速度加一', '', 13)}
    </grow-stack>
    ${sep}
    ${go('timing', '<strong>4/4</strong><small id="swing"></small>', '节拍与摇摆', 'variant="ghost" id="meter"')}
    ${tool('click', 'metronome', '节拍器 (C)', 'id="clickTrack" aria-pressed="false"', 18)}
   </div>
   <grow-stack row gap="9" id="master">
    ${tinyMeter('master', true)}
    ${tool('master-mute', 'volume', '主输出静音', 'id="masterIcon"', 18)}
    ${range('masterVol', '主音量', 82, 0, 100, 1, 'class="bare"')}
    <span id="masterLabel"></span>
   </grow-stack>
   ${tool('mobile-more', 'sliders', '播放与混音设置', 'id="mobileMore"')}
  </section>
  <grow-card id="arrange" pad="0">
   <div class="arrange-bar">
    <h2>${icon('align-left', 19)}编曲</h2>
    ${go('add-track', icon('plus', 16) + '音轨', '添加音轨', 'variant="secondary" size="sm" id="addTrack"')}
    ${go('perform', icon('grid', 16) + '<span>场景</span>', '场景发射', 'variant="ghost" size="sm" id="launch"')}
    ${sep}
    ${segment(
      'tools',
      '编辑工具',
      [
        ['pick', '选择', 'pointer'],
        ['pen', '绘制', 'edit'],
        ['split', '切分', 'scissors']
      ],
      'pick',
      'class="icon-tabs"'
    )}
    <div id="spacer"></div>
    <grow-stack row gap="1" id="clipActions">
     ${tool('clip-info', 'dots', '片段设置', '', 17)}
     ${tool('duplicate', 'copy', '复制片段 (⌘ / Ctrl + D)', '', 16)}
     ${tool('delete', 'trash', '移除片段 (Delete)', '', 16)}
    </grow-stack>
    ${sep}
    ${go('region', icon('repeat', 15) + '<span id="regionText"></span>' + icon('down', 14), '工程长度与循环范围', 'id="region" variant="ghost" size="sm"')}
    <grow-stack row gap="1" id="zoom">
     ${tool('zoom-out', 'minus', '缩小时间轴', '', 15)}
     ${tool('fit', 'maximize', '适应窗口', '', 16)}
     ${tool('zoom-in', 'plus', '放大时间轴', '', 15)}
    </grow-stack>
   </div>
   <section id="arrangement" aria-label="多轨时间轴"></section>
  </grow-card>
  <div id="splitter" role="separator" aria-label="调整编曲区高度" tabindex="0" aria-orientation="horizontal" aria-valuenow="50" aria-valuemin="25" aria-valuemax="75"></div>
  <section id="workbench" aria-label="制作">
   <grow-card id="editor" pad="0">
    <div class="editor-bar">
     ${segment(
       'panes',
       '工作区',
       [
         ['edit', '编辑器', 'matrix'],
         ['mixer', '混音台', 'sliders'],
         ['play', '演奏', 'piano'],
         ['auto', '曲线', 'bezier']
       ],
       'edit'
     )}
     <div id="editorTools"></div>
    </div>
    <div id="work"></div>
   </grow-card>
   <grow-card id="inspector" pad="0"></grow-card>
  </section>
 </main>
 <div id="hint" role="tooltip" hidden></div>`
}
