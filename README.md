# PrintFlow 4×6 Pro

PrintFlow crops shipping labels from PDF pages and prepares them for 4×6-inch or A6 stock. Use it when a carrier supplies an A4 sheet with a label, packing instructions and a receipt, but your printer takes a single thermal label.

![PrintFlow label controls](docs/anteprima.png)

## Install

1. Download and extract the source, or clone this repository.
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the directory containing `manifest.json`. The PDF libraries are bundled.

## Prepare a label

Open the extension and select a shipping PDF. Start with automatic detection, then inspect the preview. If instructions or a receipt remain in the crop, try the matching carrier preset or adjust the crop in the workspace. Select the paper size that matches the roll. A6 and 4×6 inches have different dimensions.

Check that the address, barcode and surrounding white space fit before printing. If the print preview adds a second scale adjustment, check the printer's paper size and scaling settings.

## Source map

| Directory | Purpose |
| --- | --- |
| `popup/` | File selection and settings |
| `core/` | Label detection and cropping |
| `workspace/` | Interactive preview and adjustments |
| `print/` | Print view |
| `content/`, `background/` | Browser integration |
| `libs/`, `icons/` | PDF dependencies and extension artwork |

The interface is in Italian. The [original project guide](docs/guida-originale.md) lists carrier presets and cropping modes.
