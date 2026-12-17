# City Rush

Race through Kathmandu and Lower Manhattan, or explore both cities in Free Drive. Earn credits from races and drifts, test-drive seven cars, and customize paint, tires and performance.

[Play City Rush](https://bhupin2.github.io/city-rush-playables/) · [Download the submission ZIP](https://github.com/BHUPIN2/city-rush-playables/raw/main/release/City-Rush-Playables.zip)

## How to play

- Drag the road to accelerate and steer. On a touchscreen, hold Gas and the steering buttons. With a mouse, click Gas or Drift to toggle it, then hold either steering button. Brake cancels both toggles.
- Use W or Up to accelerate, A/D or the arrows to steer, S or Down to brake, Space to drift and Shift to boost. C changes camera. P pauses.
- In Free Drive, select a starting point and waypoint. Use the map button or Tab to plan a new route, H for cruise control and U for a U-turn where permitted. In Manhattan, Q and E select the next turn. In Kathmandu, Q takes an available branch.
- Finish a race to earn credits. The career score counts total credits earned in races, including drift bonuses. Buying upgrades reduces the balance while keeping the score intact.

## YouTube Playables edition

The [Playables SDK](https://developers.google.com/youtube/gaming/playables/reference/sdk) loads before game code. It controls audio output, pause and resume. Career progress, purchases, map selection, career score and best times are saved through the SDK in a Playables session. The public web preview keeps state in memory until reload.

This edition features fictional car names and single-player races against two opponents. The original standalone game's external party service and phone sensor requests are omitted. All track, scenery, fonts and audio assets are bundled. WebGL 2 is required.

## Build and verify

Use Node.js 22 or newer, npm and Python 3. Run from the repository root.

~~~sh
npm ci
npm run build
npm test
python tests/preview.py
~~~

The preview serves only the two ZIP entries at [localhost](http://127.0.0.1:8256/) with the [Playables test policy](https://developers.google.com/youtube/gaming/playables/reference/test_suite_guide). Run the [SDK Test Suite](https://developers.google.com/youtube/gaming/playables/test_suite) using the HTTPS game URL above. Switch cities or equip a paint color to exercise cloud saves. Finish a race to report an integer score.

Upload **release/City-Rush-Playables.zip** in the [Playables Developer Portal](https://www.youtube.com/playables_portal). Choose **index.html** as the entry point. The GitHub source archive contains build tools and development files and is unsuitable for upload. Follow the [release guide](https://developers.google.com/youtube/gaming/playables/developer_portal) for artwork, device checks, age rating and review.

## Data and assets

The roads, facades, distances, junctions and traffic are adapted for arcade play. The game is unsuitable for navigation.

- Kathmandu data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived route databases in [route.json](src/route.json), [ring.json](src/ring.json) and [inner.json](src/inner.json) are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The street race route uses OSRM. See also [NH39](https://www.openstreetmap.org/relation/15099646).
- Lower Manhattan data from City of New York, NYC Open Data. Sources include [Street Centerline](https://data.cityofnewyork.us/d/inkn-q76z), [Buildings](https://data.cityofnewyork.us/d/5zhs-2jue), [Borough Boundaries](https://data.cityofnewyork.us/d/gthc-hcne) and [Parks Properties](https://data.cityofnewyork.us/d/enfh-gkve). Geometry has been clipped, simplified and projected into local coordinates.
- Three.js is distributed under the MIT license. Barlow, Barlow Condensed and Mukta are distributed under the SIL Open Font License. Their notices are included in the generated HTML. Sound is synthesized during play.
