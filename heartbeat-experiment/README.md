# Heartbeat Experiment

Does seeing my heartbeat as something alive make me feel more aware that I am alive?

This page shows a realistic 3D human heart that beats in time with a **real recorded human heartbeat**. The same heartbeat can also be shown as a plain number or as a hospital style ECG line, so I can compare the three in a small self experiment.

The full experiment plan is in [`docs/Heartbeat Experiment Plan.docx`](docs/).

## Conditions

| Code | What I look at | How |
|---|---|---|
| A | Realistic 3D heart | "A Heart" button |
| B | Number only | "B Number" button |
| C | ECG line | "C Line" button |
| D | Fingers on my wrist, eyes closed | No screen |
| E | Heart driven by my own live heartbeat | Not built yet (needs watch or chest strap) |

Daily routine: rate how alive I feel (1 to 7), draw a letter from the bag, do 3 minutes, rate again, write one sentence about what I noticed.

## Look

A quiet sci-fi medical monitor, like the bio scan screens in a lot of anime: dark screen, one cyan glow colour, scan frame corners, a slow scan line. Fonts are Rajdhani (headings and readouts) and IBM Plex Sans (reading text), both from Google Fonts. All three conditions share the same frame, so the style does not favour one of them.

During a running session the page hides whose heartbeat it is, so that knowing it cannot colour the rating. Only condition B shows a number.

## How it works

1. `data/beats.json` holds the time of every heartbeat in a real 30 minute recording.
2. Each animation frame, `app.js` checks where we are in the recording and how long ago the last beat was.
3. That time drives a `squeeze()` curve: a small atrial squeeze, then a strong ventricular squeeze, then relax.
4. The squeeze shrinks the 3D model slightly. So the heart speeds up and slows down exactly as the recorded heart did.
5. The line view plays the real ECG signal from `data/ecg.json` at the same clock.

## Files

```
index.html     page layout
style.css      look
app.js         heartbeat clock, 3D heart, ECG line, timer
data/          real heartbeat recording (beat times + ECG)
models/        3D heart model (OBJ + texture)
docs/          experiment plan
```

## Run it

Open with any local web server (opening the file directly will block the data files):

```
python3 -m http.server
```

Then visit http://localhost:8000

## Put it online with GitHub Pages

1. Create a new repository on GitHub and upload all these files.
2. Go to Settings, then Pages.
3. Under "Branch", choose `main` and `/ (root)`, then Save.
4. After a minute your page is live at `https://<your-username>.github.io/<repo-name>/`

## Data and credits

**Heartbeat:** MIT-BIH Arrhythmia Database, record 100, from PhysioNet. Open Data Commons Attribution License v1.0. A 69 year old man, about 30 minutes. Mostly normal rhythm, with 33 early (premature atrial) beats out of 2,273. This is a clinical recording, not a resting healthy volunteer.
- Moody GB, Mark RG. The impact of the MIT-BIH Arrhythmia Database. IEEE Eng in Med and Biol 20(3):45-50 (2001).
- Goldberger AL, et al. PhysioBank, PhysioToolkit, and PhysioNet. Circulation 101(23):e215-e220 (2000).
- https://physionet.org/content/mitdb/1.0.0/

**3D heart model:** taken from https://github.com/MattSchroyer/heart. That repository has no license and does not say where the scan came from. Before making this repository public, replace it with a model whose license you have checked (for example from the NIH 3D Print Exchange Heart Library, https://3d.nih.gov/collections/heart-library).

## Next steps

- Swap in a healthy resting recording (for example the Fantasia database on PhysioNet).
- Add condition E: read my own heart rate live from a watch or chest strap (Bluetooth heart rate service).
- Save each session's ratings in the page instead of on paper.
