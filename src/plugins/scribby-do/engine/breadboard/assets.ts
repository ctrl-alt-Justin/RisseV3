const base = '/scribbydo';
const asset = (name: string) => `${base}/${name}.png`;
const tray = (name: string) => ({
  tray: asset(`${name}_inactive`),
  trayHover: asset(`${name}_active-orange`),
});

export const ASSETS = {
  background: `${base}/background.webp`,
  doubleBorder: asset('double line border'),
  closeNoBorder: asset('close_no-border'),
  closeWithBorder: asset('close_with-border'),
  logo: asset('scribby-do_1'),
  breadboard: { full1: asset('breadboard_1'), ...tray('breadboard') },
  battery: { workspace: asset('battery'), ...tray('battery') },
  wire: {
    red: asset('red-wire'),
    black: asset('black-wire'),
    redTray: tray('red-wire').tray,
    redHover: tray('red-wire').trayHover,
  },
  resistor: { workspace: asset('resistor'), ...tray('resistor') },
  led: { workspace: asset('led'), pantay: asset('led_pantay'), glow: asset('led_glow'), ...tray('led') },
  pushButton: { workspace: asset('push-button'), ...tray('push-button') },
} as const;
