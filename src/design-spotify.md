title: Design a music player
sum: Songs, albums and playlists behind one play button, a player with three states, and the strange case of the song that was skipped twice.
words: spotify music streaming player song album playlist play pause skip queue state composite free premium advert strategy recommendation follow artist low level design
code: music music music
---
People listen to songs, albums and playlists, pause, skip, and follow artists. Those who do not pay hear an advert from time to time. The question sounds like "many lists". Its heart is the **player**: a small machine that gets events from two sides, from the finger of the user and from the music itself.

> ex: The jukebox in a café|You put in a coin and choose: one song, a whole record, or "the best of summer". The box does not care which of the three it was. It only needs an answer to one question: **which song comes next?** Behind the glass the arm takes one record after the other until the list is empty.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} What can I play? | "A song, an album, a playlist. A playlist may contain albums." | all three answer "which songs?"
{hot} Which buttons are there? | "Play, pause, skip." | a player with states
{good} Free and paid users? | "Free: an advert after every 2 songs, and only 2 skips." | the plan is data or a rule
{tcp} What happens if I change a playlist while it plays? | "The running music does not change." | the player keeps its own copy
{tcp} Following artists? | "I hear about new albums." | listeners
{tcp} Suggestions? | "Yes, the method will change." | a rule as an object
{warm} The sound itself, mobile, offline? | "Leave it." | we only decide **which** song
::

## Draw: one button for three things
::uml Step 1: all three are playable
interface Playable:hl@1,0 | + songs(): List of Song
record Song:ok@0,1.4 | + title, artist, genre
record Album:new@1,1.4 | + title, artist
Playlist:new@2.1,1.4 | + name | + add(playable)
Song ..|> Playable
Album ..|> Playable
Playlist ..|> Playable
Album --> 1..* Song
Playlist o--> 0..* Playable: contains
::

A song answers `songs()` with itself, an album with its songs, a playlist asks everything inside. This is [Composite](composite.html) again. The player never asks "are you an album?".

::tree The playlist "Morning"
Morning
  Weather, an album
    Rain
    Wind
    Sun
  Coffee, a song
::

## Draw: the player
::state Three states and three buttons
s:start@0,0 | STOPPED@1.2,0 | PLAYING:ok@3,0 | PAUSED:hl@3,1.5
s > STOPPED
STOPPED > PLAYING: play a list
PLAYING > PAUSED: pause
PAUSED > PLAYING: go on
PLAYING > STOPPED: last song ended
::

::uml Step 2: the player and what it needs
Player:hl@0,0.4 | - queue: List of Song | - at: int | - state: State | - playNumber: int | - skipsLeft: int | + play(playable) | + pause() | + goOn() | + skip() | + ended(playNumber)
enum Plan:new@1.6,0 | FREE advert after 2, 2 skips | PREMIUM no adverts
interface Speaker@1.6,1.3 | + start(what, playNumber)
interface Suggest:new@0,2.5 | + next(last): Song
Player --> 1 Plan
Player --> 1 Speaker: tells
Player --> 1 Suggest: asks at the end
::

`Speaker` is the part that really makes sound. We only tell it what to start. It calls `ended` when a song is over.

## The song that was skipped twice
Here is the trap that few people see. Anna presses "skip" in the very moment when the song ends by itself. Two events arrive, and both mean "next song, please". Anna wanted song 2 and hears song 3.

::lanes Skip and "ended" arrive together
x: 0, 1, 2, 3, 4
lane Finger :: 1-2 skip, go to 2:ok
lane Speaker :: 0-1 song 1 is over; 2-3 ended, go to 3:hot
mark 3: song 2 was never heard
::

A lock does not help: the two events come one after the other, both are allowed. What helps is a **number for each start**. The speaker says "start number 7 has ended". If the player is already at number 8, this message is old, and it is ignored.

::useq The old message is thrown away
Anna:actor | p: Player | sp: Speaker
1>2: start("Rain", 7)
2-->1: ok
0>1: skip()
1>2: start("Wind", 8)
2-->1: ok
1-->0: Wind
2>1: ended(7)
1>1: 7 is not 8, ignore
1-->2: ok
::

## Write
```java
import java.util.*;
import java.util.function.*;

interface Playable { List<Song> songs(); }

record Song(String title, String artist, String genre) implements Playable {
    public List<Song> songs() { return List.of(this); }
}
record Album(String title, String artist, List<Song> songs) implements Playable { }

class Playlist implements Playable {
    final String name;
    private final List<Playable> parts = new ArrayList<>();
    Playlist(String name) { this.name = name; }

    synchronized void add(Playable p) { parts.add(p); }
    public synchronized List<Song> songs() {
        return parts.stream().flatMap(p -> p.songs().stream()).toList();
    }
}
enum Plan {
    FREE(2, 2), PREMIUM(Integer.MAX_VALUE, Integer.MAX_VALUE);
    final int songsPerAdvert, skips;
    Plan(int songsPerAdvert, int skips) {
        this.songsPerAdvert = songsPerAdvert;
        this.skips = skips;
    }
}
```
```python
import sys
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum, auto
from threading import RLock
from typing import Protocol

class Playable(Protocol):
    def songs(self) -> list["Song"]: ...

@dataclass(frozen=True)
class Song:
    title: str
    artist: str
    genre: str

    def songs(self) -> list["Song"]:
        return [self]

@dataclass(frozen=True)
class Album:
    title: str
    artist: str
    tracks: tuple[Song, ...]

    def songs(self) -> list[Song]:
        return list(self.tracks)

class Playlist:
    def __init__(self, name: str) -> None:
        self.name = name
        self._parts: list[Playable] = []

    def add(self, p: Playable) -> None:
        self._parts.append(p)

    def songs(self) -> list[Song]:
        return [song for part in self._parts for song in part.songs()]

class Plan(Enum):
    FREE = (2, 2)
    PREMIUM = (sys.maxsize, sys.maxsize)

    def __init__(self, songs_per_advert: int, skips: int) -> None:
        self.songs_per_advert = songs_per_advert
        self.skips = skips
```

Look at `play`: it takes a **copy** of the songs. So a change in the playlist does not disturb the running music.

```java
class Player {
    enum State { STOPPED, PLAYING, PAUSED }
    private final Plan plan;
    private final BiConsumer<String, Integer> speaker;      // what, start number
    private final UnaryOperator<Song> suggest;              // the song after the last one
    private List<Song> queue = List.of();
    private State state = State.STOPPED;
    private int at, playNumber, sinceAdvert, skipsLeft;

    Player(Plan plan, BiConsumer<String, Integer> speaker, UnaryOperator<Song> suggest) {
        this.plan = plan;
        this.speaker = speaker;
        this.suggest = suggest;
        this.skipsLeft = plan.skips;
    }
    synchronized void play(Playable p) {
        queue = new ArrayList<>(p.songs());
        if (!queue.isEmpty()) start(0);
    }
    synchronized void pause() { if (state == State.PLAYING) state = State.PAUSED; }
    synchronized void goOn() { if (state == State.PAUSED) state = State.PLAYING; }

    synchronized boolean skip() {
        if (state == State.STOPPED || skipsLeft == 0) return false;
        skipsLeft--;
        next();
        return true;
    }
    synchronized void ended(int number) {
        if (number == playNumber) next();                   // else: an old message
    }
    synchronized String now() { return state + " " + queue.get(at).title(); }

    private void next() {
        if (at + 1 == queue.size()) {
            Song more = suggest.apply(queue.get(at));
            if (more == null) { state = State.STOPPED; return; }
            queue.add(more);
        }
        start(at + 1);
    }
    private void start(int index) {
        at = index;
        state = State.PLAYING;
        if (sinceAdvert == plan.songsPerAdvert) {
            speaker.accept("advert", 0);
            sinceAdvert = 0;
        }
        sinceAdvert++;
        speaker.accept(queue.get(at).title(), ++playNumber);
    }
}
```
```python
class State(Enum):
    STOPPED = auto()
    PLAYING = auto()
    PAUSED = auto()

class Player:
    def __init__(self, plan: Plan, speaker: Callable[[str, int], None],
                 suggest: Callable[[Song], Song | None]) -> None:
        self._plan = plan
        self._speaker = speaker         # what, start number
        self._suggest = suggest         # the song after the last one
        self._queue: list[Song] = []
        self._state = State.STOPPED
        self._at = 0
        self._play_number = 0
        self._since_advert = 0
        self._skips_left = plan.skips
        self._lock = RLock()

    def play(self, p: Playable) -> None:
        with self._lock:
            self._queue = list(p.songs())
            if self._queue:
                self._start(0)

    def pause(self) -> None:
        with self._lock:
            if self._state is State.PLAYING:
                self._state = State.PAUSED

    def go_on(self) -> None:
        with self._lock:
            if self._state is State.PAUSED:
                self._state = State.PLAYING

    def skip(self) -> bool:
        with self._lock:
            if self._state is State.STOPPED or self._skips_left == 0:
                return False
            self._skips_left -= 1
            self._next()
            return True

    def ended(self, number: int) -> None:
        with self._lock:
            if number == self._play_number:     # else: an old message
                self._next()

    def now(self) -> str:
        with self._lock:
            return f"{self._state.name} {self._queue[self._at].title}"

    def _next(self) -> None:
        if self._at + 1 == len(self._queue):
            more = self._suggest(self._queue[self._at])
            if more is None:
                self._state = State.STOPPED
                return
            self._queue.append(more)
        self._start(self._at + 1)

    def _start(self, index: int) -> None:
        self._at = index
        self._state = State.PLAYING
        if self._since_advert == self._plan.songs_per_advert:
            self._speaker("advert", 0)
            self._since_advert = 0
        self._since_advert += 1
        self._play_number += 1
        self._speaker(self._queue[self._at].title, self._play_number)
```

A morning without paying. Watch the call `ended(1)`, which comes too late:

```java
Song rain = new Song("Rain", "Olsen", "calm"), wind = new Song("Wind", "Olsen", "calm");
Song sun = new Song("Sun", "Olsen", "calm"), coffee = new Song("Coffee", "Park", "jazz");
Song tea = new Song("Tea", "Park", "jazz");
Playlist morning = new Playlist("Morning");
morning.add(new Album("Weather", "Olsen", List.of(rain, wind, sun)));
morning.add(coffee);

List<Song> all = List.of(rain, wind, sun, coffee, tea);
UnaryOperator<Song> sameGenre = last -> all.stream()
    .filter(s -> s.genre().equals(last.genre()) && all.indexOf(s) > all.indexOf(last))
    .findFirst().orElse(null);
Player p = new Player(Plan.FREE,
    (what, n) -> System.out.println("  " + n + " " + what), sameGenre);
p.play(morning);
morning.add(tea);
p.skip();
p.ended(1);
p.pause();
System.out.println(p.now());
p.goOn();
p.ended(2);
p.skip();
System.out.println("third skip: " + (p.skip() ? "yes" : "no"));
p.ended(4);
p.ended(5);
System.out.println(p.now());
```
```python
rain, wind = Song("Rain", "Olsen", "calm"), Song("Wind", "Olsen", "calm")
sun, coffee = Song("Sun", "Olsen", "calm"), Song("Coffee", "Park", "jazz")
tea = Song("Tea", "Park", "jazz")
morning = Playlist("Morning")
morning.add(Album("Weather", "Olsen", (rain, wind, sun)))
morning.add(coffee)

all_songs = [rain, wind, sun, coffee, tea]

def same_genre(last: Song) -> Song | None:
    later = all_songs[all_songs.index(last) + 1:]
    return next((s for s in later if s.genre == last.genre), None)

p = Player(Plan.FREE, lambda what, n: print(f"  {n} {what}"), same_genre)
p.play(morning)
morning.add(tea)
p.skip()
p.ended(1)
p.pause()
print(p.now())
p.go_on()
p.ended(2)
p.skip()
print("third skip:", "yes" if p.skip() else "no")
p.ended(4)
p.ended(5)
print(p.now())
```
```text
  1 Rain
  2 Wind
PAUSED Wind
  0 advert
  3 Sun
  4 Coffee
third skip: no
  0 advert
  5 Tea
STOPPED Tea
```

"Tea" was not in the copied queue. It came from the suggestion rule, because the last song was jazz too.

## Change
::stack What else the interviewer may ask
cols: new wish | what changes
{good} Suggest what friends hear | another `suggest` rule, see [Strategy](strategy.html)
{good} "New album of Olsen!" | an artist has followers, see [Observer](observer.html)
{tcp} Mixed order | the player shuffles its own copy, the playlist stays as it is
{tcp} "Only 6 skips per hour" | keep the times of the skips, as in the [rate limiter](design-rate-limiter.html)
{warm} Phone and laptop, one music | one player per person on the server, both devices send buttons to it
{warm} The buttons do much more | three states with many methods: now the [State](state.html) pattern pays off
::

> tip: Should you use the State pattern at once? With three states and one `if` per method an enum is clearer. Say from which point on you would change it.

## How to say it
> "Song, album and playlist share one method that returns songs, so the player does not care what it plays. The player copies the songs into its queue and has three states. The speaker reports the end of a song with a start number. If that number is old, because the user has skipped in the meantime, the message is ignored. Free and paid differ in two numbers, so the plan is an enum with data."

## The official words
| They say | It means |
| **Race condition** | The result depends on which event comes first |
| **Stale event** | A message about something old, here a song that is over |
| **Defensive copy** | The player keeps its own list, so nobody can disturb it |
| **Recommendation** | Another word for a suggestion |
| **Observer pattern** | Fans hear about a new album |
| **Finite state machine** | Stopped, playing, paused, and the steps between them |

!! One question, `songs()`, makes song, album and playlist the same for the player.
!! The player works on its own copy of the list.
!! Late messages carry a number. An old number is ignored.

?? Why does the player copy the songs when it starts a playlist?
Somebody can change the playlist while it plays. With its own copy the running music and the position in it stay right.
?? The user skips in the moment when the song ends. Why does a lock not solve this?
The two events do not overlap, they come one after the other, and each alone is allowed. The player must see that the second one speaks about an old song. The start number shows it.
?? How do free and paid users differ in the code?
Only in two numbers of the enum `Plan`: songs between adverts and allowed skips. The player has no `if (premium)`.
?? What does the player do after the last song?
It asks the suggestion rule for one more song. If the rule has none, the state becomes STOPPED.
?? When would you use the State pattern here?
When there are more states and each button does something different in each of them. For three states with one short condition the enum is easier to read.
