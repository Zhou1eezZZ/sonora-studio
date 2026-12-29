import 'grow-ui/register/button'
import 'grow-ui/register/card'
import 'grow-ui/register/stack'
import 'grow-ui/register/grid'
import 'grow-ui/register/switch'
import 'grow-ui/register/input'
import 'grow-ui/register/slider'
import 'grow-ui/register/dialog'
import 'grow-ui/register/segmented'
import 'grow-ui/register/select'
import 'grow-ui/register/stepper'
import 'grow-ui/register/progress'
import 'grow-ui/register/file-picker'
import { GrowIcon } from 'grow-ui/register/icon'
export { notify } from 'grow-ui/overlays'
export { getTheme, resolvedTheme, setTheme } from 'grow-ui/theme'
import arrowIcon from 'grow-icons/arrow'
import arrowDownIcon from 'grow-icons/arrow-down'
import arrowUpIcon from 'grow-icons/arrow-up'
import chevronIcon from 'grow-icons/chevron'
import chevronLeftIcon from 'grow-icons/chevron-left'
import downIcon from 'grow-icons/down'
import closeIcon from 'grow-icons/close'
import checkIcon from 'grow-icons/check'
import plusIcon from 'grow-icons/plus'
import minusIcon from 'grow-icons/minus'
import folderOpenIcon from 'grow-icons/folder-open'
import fileTextIcon from 'grow-icons/file-text'
import saveIcon from 'grow-icons/save'
import exportIcon from 'grow-icons/export'
import downloadIcon from 'grow-icons/download'
import copyIcon from 'grow-icons/copy'
import trashIcon from 'grow-icons/trash'
import undoIcon from 'grow-icons/undo'
import redoIcon from 'grow-icons/redo'
import editIcon from 'grow-icons/edit'
import playIcon from 'grow-icons/play'
import pauseIcon from 'grow-icons/pause'
import recordIcon from 'grow-icons/record'
import stopIcon from 'grow-icons/stop'
import replayIcon from 'grow-icons/replay'
import repeatIcon from 'grow-icons/repeat'
import metronomeIcon from 'grow-icons/metronome'
import clockIcon from 'grow-icons/clock'
import keyboardIcon from 'grow-icons/keyboard'
import volumeIcon from 'grow-icons/volume'
import muteIcon from 'grow-icons/mute'
import headphonesIcon from 'grow-icons/headphones'
import cassetteIcon from 'grow-icons/cassette'
import musicIcon from 'grow-icons/music'
import layersIcon from 'grow-icons/layers'
import pianoIcon from 'grow-icons/piano'
import equalizerIcon from 'grow-icons/equalizer'
import wavesIcon from 'grow-icons/waves'
import waveformIcon from 'grow-icons/waveform'
import slidersIcon from 'grow-icons/sliders'
import drumIcon from 'grow-icons/drum'
import guitarIcon from 'grow-icons/guitar'
import bellIcon from 'grow-icons/bell'
import windIcon from 'grow-icons/wind'
import pointerIcon from 'grow-icons/pointer'
import scissorsIcon from 'grow-icons/scissors'
import matrixIcon from 'grow-icons/matrix'
import gridIcon from 'grow-icons/grid'
import dotsIcon from 'grow-icons/dots'
import settingsIcon from 'grow-icons/settings'
import powerIcon from 'grow-icons/power'
import diceIcon from 'grow-icons/dice'
import sparkIcon from 'grow-icons/spark'
import minimizeIcon from 'grow-icons/minimize'
import maximizeIcon from 'grow-icons/maximize'
import moonIcon from 'grow-icons/moon'
import sunIcon from 'grow-icons/sun'
import systemIcon from 'grow-icons/system'
import zoomInIcon from 'grow-icons/zoom-in'
import zoomOutIcon from 'grow-icons/zoom-out'
import alignLeftIcon from 'grow-icons/align-left'
import eraserIcon from 'grow-icons/eraser'
import uploadIcon from 'grow-icons/upload'
import paletteIcon from 'grow-icons/palette'
import bezierIcon from 'grow-icons/bezier'
import filterIcon from 'grow-icons/filter'
import compareHorizontalIcon from 'grow-icons/compare-horizontal'
import fullscreenIcon from 'grow-icons/fullscreen'
import eyeIcon from 'grow-icons/eye'
import vinylIcon from 'grow-icons/vinyl'
import chevronsUpDownIcon from 'grow-icons/chevrons-up-down'

import planetIcon from 'grow-icons/planet'
import pulseIcon from 'grow-icons/pulse'
const artwork = [
  planetIcon,
  pulseIcon,
  arrowIcon,
  arrowDownIcon,
  arrowUpIcon,
  chevronIcon,
  chevronLeftIcon,
  downIcon,
  closeIcon,
  checkIcon,
  plusIcon,
  minusIcon,
  folderOpenIcon,
  fileTextIcon,
  saveIcon,
  exportIcon,
  downloadIcon,
  copyIcon,
  trashIcon,
  undoIcon,
  redoIcon,
  editIcon,
  playIcon,
  pauseIcon,
  recordIcon,
  stopIcon,
  replayIcon,
  repeatIcon,
  metronomeIcon,
  clockIcon,
  keyboardIcon,
  volumeIcon,
  muteIcon,
  headphonesIcon,
  cassetteIcon,
  musicIcon,
  layersIcon,
  pianoIcon,
  equalizerIcon,
  wavesIcon,
  waveformIcon,
  slidersIcon,
  drumIcon,
  guitarIcon,
  bellIcon,
  windIcon,
  pointerIcon,
  scissorsIcon,
  matrixIcon,
  gridIcon,
  dotsIcon,
  settingsIcon,
  powerIcon,
  diceIcon,
  sparkIcon,
  minimizeIcon,
  maximizeIcon,
  moonIcon,
  sunIcon,
  systemIcon,
  zoomInIcon,
  zoomOutIcon,
  alignLeftIcon,
  eraserIcon,
  uploadIcon,
  paletteIcon,
  bezierIcon,
  filterIcon,
  compareHorizontalIcon,
  fullscreenIcon,
  eyeIcon,
  vinylIcon,
  chevronsUpDownIcon
]
GrowIcon.register(
  Object.fromEntries(artwork.map((g) => [g.name, g.paths])),
  Object.fromEntries(artwork.map((g) => [g.name, g.motion]))
)
