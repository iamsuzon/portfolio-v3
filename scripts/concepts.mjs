// Each concept pairs the design story with two illustrated interface studies.
export const concepts = {
  forma: {
    story: [
      ['Choosing a chair online', 'A shopper can’t test the fabric or walk around a chair on a product page. Forma gives the chair most of the space and keeps its price beside it, so the first comparison is between the shape, the finish and the cost.'],
      ['One decision at a time', 'Four swatches sit beside the upholstery. The ring around the active color gives the selection a second cue beyond color. The next view carries the finish name into the bag so a shopper can double-check it before checkout.']
    ],
    captions: ['The finish selector pairs each swatch with a fabric name.', 'The bag keeps the chosen color, quantity and price together.'],
    colors: ['#efe3d5','#fffaf3','#201a16','#be490d']
  },
  ledger: {
    story: [
      ['Where did the balance change?', 'A bank balance is a snapshot. The useful story is often in the gap between two dates. Ledger puts a time range beside the total and draws the balance across that period.'],
      ['From a trend to a payment', 'The monthly view brings the shape of the month into focus. The activity view gives individual changes a name, a date and a signed amount. A salary payment and a small purchase are easy to distinguish even without color.']
    ],
    captions: ['A monthly balance view with a highlighted closing value.', 'The activity list separates incoming payments from spending.'],
    colors: ['#e5dcff','#ffffff','#1c1232','#6b2ff0']
  },
  roam: {
    story: [
      ['From a landscape to a route', 'A mountain photograph can make someone want to travel while leaving practical questions open. Roam uses the landscape as the first invitation, with one clear place to start planning.'],
      ['Setting expectations', 'A trail profile puts distance, elevation and duration in one view. The itinerary breaks the route into days so travelers can picture the climb, the overnight stops and the return before choosing a date.']
    ],
    captions: ['A sample ridge walk with distance and elevation gain.', 'The three-day itinerary sets out each stage of the trip.'],
    colors: ['#c4d7de','#f5faf9','#122e36','#286479']
  },
  tempo: {
    story: [
      ['Catching the first sentence', 'When a meeting starts, every extra tap risks losing the opening thought. Tempo puts a single record control in reach and gives the recording time a prominent place once the microphone is on.'],
      ['Finding the moment again', 'Playback changes the emphasis. A waveform makes pauses visible and gives the listener a place to seek. Short skip controls help replay the start of a sentence without restarting the meeting.']
    ],
    captions: ['Elapsed time and a live waveform show recording progress.', 'The playhead and 15-second controls help find a passage again.'],
    colors: ['#b8cffe','#f6f7ff','#1d1951','#483df1']
  },
  morrow: {
    story: [
      ['Which matcha fits the morning?', 'A row of similar green tins can make choosing a blend difficult. Morrow gives each blend a distinct name, then connects the choice to how someone actually prepares their drink.'],
      ['From the tin to the cup', 'The blend guide starts with the difference between whisking tea with water and making a latte. A short preparation view follows the same sequence someone would use at the kitchen counter.']
    ],
    captions: ['The blend guide compares how each tea is served.', 'A short brewing guide follows the preparation of a bowl of matcha.'],
    colors: ['#dae5b0','#f9fae9','#273611','#53682a']
  },
  orbit: {
    story: [
      ['Reading the last 24 hours', 'A service can be online and still feel slow. Orbit puts response time beside uptime and the active server count, giving the person on call context for a change in traffic.'],
      ['Following a spike', 'A time series makes a burst of latency easy to locate. The server view follows it with individual response times so the team can see whether one machine stands out. Text labels keep the status readable alongside the color cues.']
    ],
    captions: ['The latency view highlights a spike within the last day.', 'Response times by server help narrow down a slowdown.'],
    colors: ['#312e30','#16161a','#fcfaff','#ff793f']
  },
  'still-studio': {
    story: [
      ['Letting the building lead', 'The opening image sets concrete against the soft edges of a tree. A restrained black-and-white palette carries that contrast through the portfolio and keeps the wordmark readable over the architecture.'],
      ['A second way to read a building', 'A project page can move from the impression of a photograph to the precision of a plan. The two studies below show how an elevation and a courtyard plan can explain the same building at different scales.']
    ],
    captions: ['The elevation studies the rhythm of solid walls and openings.', 'A plan view shows how the rooms wrap around a central courtyard.'],
    colors: ['#d7d6d2','#f9f8f5','#141414','#474742']
  },
  petal: {
    story: [
      ['A gift or a weekly ritual?', 'A one-off bouquet and a regular flower delivery start with different questions. Petal makes a seasonal bunch the first thing a visitor sees, then gives subscriptions a separate place in the navigation.'],
      ['Making delivery clear', 'The first choice is the size of the bouquet. The delivery view then puts the selected day beside the repeat schedule, so someone buying a gift can check that it will arrive just once.']
    ],
    captions: ['A bouquet size can be compared by stem count and price.', 'The delivery picker keeps the date and repeat schedule together.'],
    colors: ['#ffbdc9','#fff0ee','#671227','#b40932']
  },
  stride: {
    story: [
      ['Before and after a run', 'Before a run, the key action is starting the timer. Afterward, the runner wants to know how far they went and where their pace changed. Stride gives those moments separate screens.'],
      ['Reading the route', 'A bright route line stands out against a dark map. Distance and total time anchor the route summary. Kilometer splits add a closer look at the opening pace and how it changed along the way.']
    ],
    captions: ['The route summary pairs the finished loop with distance and time.', 'Split bars compare the first four kilometers of the run.'],
    colors: ['#e3f779','#151816','#fafdf9','#dfff31']
  }
};
