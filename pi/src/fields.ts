export type Kind = "select" | "text" | "number" | "checkbox";

export type Field = {
  key: string;
  label: string;
  kind: Kind;
  options?: [string, string][];
  actions: string[];
  placeholder?: string;
};

const range = (count: number, value: (index: number) => string, label: (index: number) => string): [string, string][] =>
  Array.from({ length: count }, (_, index) => [value(index + 1), label(index + 1)]);

export const VIDEO_SOURCES: [string, string][] = [
  ...range(8, (i) => `hdmi:${i}`, (i) => `HDMI ${i}`),
  ...range(8, (i) => `sdi:${i}`, (i) => `SDI ${i}`),
  ...range(16, (i) => `still:${i}`, (i) => `Still ${i}`),
  ...range(20, (i) => `input:${i}`, (i) => `Input ${i}`)
];

export const SWITCHES: [string, string][] = [
  ...range(10, (i) => `pgm_a_${i}`, (i) => `PGM/A ${i}`),
  ...range(10, (i) => `pst_b_${i}`, (i) => `PRV/B ${i}`),
  ...range(10, (i) => `aux_${i}`, (i) => `AUX ${i}`),
  ["cut", "CUT"],
  ["auto", "AUTO"],
  ["transition", "TRANSITION"],
  ["mode", "MODE"],
  ["input_assign", "INPUT ASSIGN"],
  ["pgm_center", "PGM encoder"],
  ["pst_center", "PRV encoder"],
  ["split_a", "SPLIT A"],
  ["split_b", "SPLIT B"],
  ["auto_mixing", "AUTO MIXING"],
  ["capture", "CAPTURE"],
  ["user_1", "USER 1"],
  ["user_2", "USER 2"],
  ["user_3", "USER 3"],
  ["user_4", "USER 4"],
  ["pinp1_pgm", "PinP1 PGM"],
  ["pinp1_pvw", "PinP1 PRV"],
  ["pinp2_pgm", "PinP2 PGM"],
  ["pinp2_pvw", "PinP2 PRV"],
  ["pinp3_pgm", "PinP3 PGM"],
  ["pinp3_pvw", "PinP3 PRV"],
  ["pinp4_pgm", "PinP4 PGM"],
  ["pinp4_pvw", "PinP4 PRV"],
  ["dsk1_pgm", "DSK1 PGM"],
  ["dsk1_pvw", "DSK1 PRV"],
  ["dsk2_pgm", "DSK2 PGM"],
  ["dsk2_pvw", "DSK2 PRV"],
  ["menu", "MENU"],
  ["exit", "EXIT"],
  ["enter", "ENTER"],
  ["output_fade", "OUTPUT FADE"],
  ["sequencer_on", "SEQUENCER ON"],
  ["sequencer_auto", "SEQUENCER AUTO"],
  ["sequencer_prev", "SEQUENCER PREV"],
  ["sequencer_next", "SEQUENCER NEXT"]
];

export const INPUT_ASSIGNS: [string, string][] = [
  ...range(8, (i) => `hdmi${i}`, (i) => `HDMI ${i}`),
  ...range(8, (i) => `sdi${i}`, (i) => `SDI ${i}`),
  ...range(16, (i) => `still${i}`, (i) => `Still ${i}`)
];

export const FREEZE_INPUTS: [string, string][] = [
  ...range(8, (i) => `hdmi:${i}`, (i) => `HDMI ${i}`),
  ...range(8, (i) => `sdi:${i}`, (i) => `SDI ${i}`)
];

export const DEFAULTS = {
  host: "",
  password: "0000",
  connection_mode: "manual",
  connection_verified: "false",
  source: "hdmi:1",
  switch: "pgm_a_1",
  channel: "1",
  input_assign: "hdmi1",
  output: "hdmi1",
  output_assign: "program",
  aux_bus: "1",
  aux_op: "source",
  link_mode: "off",
  mix_layer: "pgm_pinp1",
  pinp_key: "1",
  pinp_op: "bus",
  bus: "pgm",
  pinp_type: "pinp",
  shape: "rect",
  border_color: "white",
  chroma_color: "green",
  dsk_ch: "1",
  dsk_op: "bus",
  dsk_type: "luma_white",
  trans_op: "time",
  trans_time: "mix_wipe",
  tenths: "10",
  trans_type: "mix",
  mix_type: "mix",
  wipe_type: "h",
  wipe_direction: "normal",
  mem_op: "load",
  slot: "1",
  freeze_op: "on",
  freeze_type: "all",
  freeze_input: "hdmi:1",
  macro_n: "1",
  camera_id: "1",
  cam_op: "preset",
  preset: "1",
  pan: "left",
  tilt: "up",
  zoom: "in_slow",
  focus: "far",
  pt_speed: "1",
  value: "",
  enable: "false",
  muted: "false",
  linked: "false",
  auto_focus: "false",
  exposure_auto: "false"
};

export type Settings = typeof DEFAULTS;

export const FIELDS: Field[] = [
  { key: "source", label: "Source", kind: "select", options: VIDEO_SOURCES, actions: ["select.pgm", "select.pst", "aux", "pinp", "dsk", "camera"] },
  {
    key: "tally_check",
    label: "Tally Check",
    kind: "select",
    options: [
      ["off", "Off"],
      ["prv", "PRV"],
      ["pgm", "PGM"],
      ["both", "PRV/PGM"]
    ],
    actions: ["select.pgm", "select.pst"]
  },
  { key: "switch", label: "Switch", kind: "select", options: SWITCHES, actions: ["panel.switch"] },
  { key: "channel", label: "Channel", kind: "select", options: range(10, (i) => String(i), (i) => `Input ${i}`), actions: ["input.assign"] },
  { key: "input_assign", label: "Assign", kind: "select", options: INPUT_ASSIGNS, actions: ["input.assign"] },
  {
    key: "output",
    label: "Output",
    kind: "select",
    options: [
      ["hdmi1", "HDMI 1"],
      ["hdmi2", "HDMI 2"],
      ["hdmi3", "HDMI 3"],
      ["sdi1", "SDI 1"],
      ["sdi2", "SDI 2"],
      ["sdi3", "SDI 3"],
      ["usb", "USB"]
    ],
    actions: ["output.assign"]
  },
  {
    key: "output_assign",
    label: "Bus",
    kind: "select",
    options: [
      ["program", "Program"],
      ["sub_program", "Sub Program"],
      ["preview", "PRV"],
      ["aux1", "AUX 1"],
      ["aux2", "AUX 2"],
      ["aux3", "AUX 3"],
      ["dsk1", "DSK1 Source"],
      ["dsk2", "DSK2 Source"],
      ["multiview", "Multi-View"],
      ["input16", "16-Input View"],
      ["still16", "16-Still View"]
    ],
    actions: ["output.assign"]
  },
  {
    key: "aux_bus",
    label: "AUX",
    kind: "select",
    options: [
      ["1", "AUX 1"],
      ["2", "AUX 2"],
      ["3", "AUX 3"]
    ],
    actions: ["aux"]
  },
  {
    key: "aux_op",
    label: "Operation",
    kind: "select",
    options: [
      ["source", "Source"],
      ["mute", "Mute"],
      ["linked", "Linked"],
      ["link_mode", "Link mode"]
    ],
    actions: ["aux"]
  },
  {
    key: "link_mode",
    label: "Link mode",
    kind: "select",
    options: [
      ["off", "Off"],
      ["auto", "Auto"],
      ["manual", "Manual"]
    ],
    actions: ["aux"]
  },
  {
    key: "mix_layer",
    label: "Layer",
    kind: "select",
    options: [
      ["pgm_pinp1", "PGM PinP 1"],
      ["pgm_pinp2", "PGM PinP 2"],
      ["pgm_pinp3", "PGM PinP 3"],
      ["pgm_pinp4", "PGM PinP 4"],
      ["pgm_dsk1", "PGM DSK 1"],
      ["pgm_dsk2", "PGM DSK 2"],
      ["sub_pinp1", "SUB PinP 1"],
      ["sub_pinp2", "SUB PinP 2"],
      ["sub_pinp3", "SUB PinP 3"],
      ["sub_pinp4", "SUB PinP 4"],
      ["sub_dsk1", "SUB DSK 1"],
      ["sub_dsk2", "SUB DSK 2"]
    ],
    actions: ["layer.enable"]
  },
  {
    key: "pinp_key",
    label: "PinP",
    kind: "select",
    options: range(4, (i) => String(i), (i) => `Key ${i}`),
    actions: ["pinp"]
  },
  {
    key: "pinp_op",
    label: "Operation",
    kind: "select",
    options: [
      ["bus", "On PGM/PRV"],
      ["source", "Source"],
      ["type", "Type"],
      ["fade", "Fade"],
      ["position_h", "Position H (x10)"],
      ["position_v", "Position V (x10)"],
      ["size", "Size (x10)"],
      ["crop_h", "Crop H (x10)"],
      ["crop_v", "Crop V (x10)"],
      ["shape", "Shape"],
      ["border_color", "Border color"],
      ["border_width", "Border width"],
      ["view_h", "View H (x10)"],
      ["view_v", "View V (x10)"],
      ["view_zoom", "View zoom"],
      ["key_level", "Key level"],
      ["key_gain", "Key gain"],
      ["mix_level", "Mix level"],
      ["chroma", "Chroma color"],
      ["hue_width", "Hue width"],
      ["hue_fine", "Hue fine"],
      ["sat_width", "Sat width"],
      ["sat_fine", "Sat fine"],
      ["border_r", "Border R"],
      ["border_g", "Border G"],
      ["border_b", "Border B"]
    ],
    actions: ["pinp"]
  },
  {
    key: "bus",
    label: "Bus",
    kind: "select",
    options: [
      ["pgm", "Program"],
      ["pvw", "PRV"]
    ],
    actions: ["pinp", "dsk"]
  },
  {
    key: "pinp_type",
    label: "Type",
    kind: "select",
    options: [
      ["pinp", "PinP"],
      ["luma_white", "Luminance White"],
      ["luma_black", "Luminance Black"],
      ["chroma", "Chroma"]
    ],
    actions: ["pinp"]
  },
  {
    key: "shape",
    label: "Shape",
    kind: "select",
    options: [
      ["rect", "Rectangle"],
      ["circle", "Circle"],
      ["diamond", "Diamond"]
    ],
    actions: ["pinp"]
  },
  {
    key: "border_color",
    label: "Border",
    kind: "select",
    options: [
      ["white", "White"],
      ["yellow", "Yellow"],
      ["cyan", "Cyan"],
      ["green", "Green"],
      ["magenta", "Magenta"],
      ["red", "Red"],
      ["blue", "Blue"],
      ["black", "Black"],
      ["custom", "Custom"],
      ["soft", "Soft Edge"]
    ],
    actions: ["pinp"]
  },
  {
    key: "chroma_color",
    label: "Chroma",
    kind: "select",
    options: [
      ["green", "Green"],
      ["blue", "Blue"]
    ],
    actions: ["pinp"]
  },
  {
    key: "dsk_ch",
    label: "DSK",
    kind: "select",
    options: [
      ["1", "DSK 1"],
      ["2", "DSK 2"]
    ],
    actions: ["dsk"]
  },
  {
    key: "dsk_op",
    label: "Operation",
    kind: "select",
    options: [
      ["bus", "On PGM/PRV"],
      ["key_source", "Key source"],
      ["fill_source", "Fill source"],
      ["type", "Type"]
    ],
    actions: ["dsk"]
  },
  {
    key: "dsk_type",
    label: "DSK type",
    kind: "select",
    options: [
      ["luma_white", "Luminance White"],
      ["luma_black", "Luminance Black"],
      ["chroma", "Chroma"]
    ],
    actions: ["dsk"]
  },
  {
    key: "trans_op",
    label: "Operation",
    kind: "select",
    options: [
      ["time", "Time"],
      ["type", "Mix / Wipe"],
      ["mix_type", "Mix type"],
      ["wipe_type", "Wipe type"],
      ["wipe_direction", "Wipe direction"]
    ],
    actions: ["transition"]
  },
  {
    key: "trans_time",
    label: "Target",
    kind: "select",
    options: [
      ["mix_wipe", "Mix/Wipe"],
      ["pinp1", "PinP 1"],
      ["pinp2", "PinP 2"],
      ["pinp3", "PinP 3"],
      ["pinp4", "PinP 4"],
      ["dsk1", "DSK 1"],
      ["dsk2", "DSK 2"],
      ["output_fade", "Output fade"]
    ],
    actions: ["transition"]
  },
  { key: "tenths", label: "Tenths", kind: "number", actions: ["transition"] },
  {
    key: "trans_type",
    label: "Mix/Wipe",
    kind: "select",
    options: [
      ["mix", "Mix"],
      ["wipe", "Wipe"]
    ],
    actions: ["transition"]
  },
  {
    key: "mix_type",
    label: "Mix type",
    kind: "select",
    options: [
      ["mix", "MIX"],
      ["fam", "FAM"],
      ["nam", "NAM"]
    ],
    actions: ["transition"]
  },
  {
    key: "wipe_type",
    label: "Wipe",
    kind: "select",
    options: [
      ["h", "Horizontal"],
      ["v", "Vertical"],
      ["ul", "Upper Left"],
      ["ur", "Upper Right"],
      ["ll", "Lower Left"],
      ["lr", "Lower Right"],
      ["hc", "H Center"],
      ["vc", "V Center"]
    ],
    actions: ["transition"]
  },
  {
    key: "wipe_direction",
    label: "Direction",
    kind: "select",
    options: [
      ["normal", "Normal"],
      ["reverse", "Reverse"],
      ["round", "Round trip"]
    ],
    actions: ["transition"]
  },
  {
    key: "mem_op",
    label: "Operation",
    kind: "select",
    options: [
      ["load", "Load"],
      ["save", "Save"],
      ["init", "Initialize"]
    ],
    actions: ["memory"]
  },
  { key: "slot", label: "Slot", kind: "select", options: range(30, (i) => String(i), (i) => String(i)), actions: ["memory"] },
  {
    key: "freeze_op",
    label: "Operation",
    kind: "select",
    options: [
      ["on", "On/Off"],
      ["type", "Type"],
      ["select", "Select input"]
    ],
    actions: ["freeze"]
  },
  {
    key: "freeze_type",
    label: "Type",
    kind: "select",
    options: [
      ["all", "All"],
      ["select", "Select"]
    ],
    actions: ["freeze"]
  },
  { key: "freeze_input", label: "Input", kind: "select", options: FREEZE_INPUTS, actions: ["freeze"] },
  { key: "macro_n", label: "Macro", kind: "number", actions: ["macro"] },
  { key: "camera_id", label: "Camera", kind: "select", options: range(16, (i) => String(i), (i) => `Camera ${i}`), actions: ["camera"] },
  {
    key: "cam_op",
    label: "Operation",
    kind: "select",
    options: [
      ["preset", "Preset"],
      ["pan", "Pan (hold)"],
      ["tilt", "Tilt (hold)"],
      ["zoom", "Zoom (hold)"],
      ["focus", "Focus (hold)"],
      ["pt_speed", "Pan/Tilt speed"],
      ["auto_focus", "Auto focus"],
      ["exposure", "Exposure auto"],
      ["tally", "Tally follow"]
    ],
    actions: ["camera"]
  },
  {
    key: "preset",
    label: "Preset",
    kind: "select",
    options: [...range(10, (i) => String(i), (i) => String(i)), ["none", "None"]],
    actions: ["camera"]
  },
  {
    key: "pan",
    label: "Pan",
    kind: "select",
    options: [
      ["left", "Left"],
      ["right", "Right"]
    ],
    actions: ["camera"]
  },
  {
    key: "tilt",
    label: "Tilt",
    kind: "select",
    options: [
      ["up", "Up"],
      ["down", "Down"]
    ],
    actions: ["camera"]
  },
  {
    key: "zoom",
    label: "Zoom",
    kind: "select",
    options: [
      ["in_slow", "In slow"],
      ["in_fast", "In fast"],
      ["out_slow", "Out slow"],
      ["out_fast", "Out fast"]
    ],
    actions: ["camera"]
  },
  {
    key: "focus",
    label: "Focus",
    kind: "select",
    options: [
      ["far", "Far"],
      ["near", "Near"]
    ],
    actions: ["camera"]
  },
  { key: "pt_speed", label: "Speed", kind: "number", actions: ["camera"] },
  { key: "value", label: "Value", kind: "text", placeholder: "numeric / link mode", actions: ["pinp", "aux", "transition"] },
  { key: "enable", label: "Enable", kind: "checkbox", actions: ["layer.enable", "pinp", "dsk", "freeze"] },
  { key: "muted", label: "Muted", kind: "checkbox", actions: ["aux"] },
  { key: "linked", label: "Linked", kind: "checkbox", actions: ["aux"] },
  { key: "auto_focus", label: "Auto focus", kind: "checkbox", actions: ["camera"] },
  { key: "exposure_auto", label: "Auto exposure", kind: "checkbox", actions: ["camera"] }
];