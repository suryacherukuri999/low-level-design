title: Design a parcel locker
sum: A courier puts a parcel in, you take it out hours later with a code. Doors in three sizes, codes that nobody can guess, and parcels that nobody fetches.
words: amazon locker parcel package locker delivery pickup code pin expire size smallest fit compartment courier strategy scheduler low level design
code: lock lock
---
At the station stands a wall with many small doors. A courier puts your parcel behind one of them. You get a code by message, come after work, type the code, and the door opens. The question is known from interviews at Amazon, which has such lockers itself. It is a small design with three nice details: the right door, the code, and time.

> ex: The milk box beside the door|In some villages a wooden box hangs beside each front door. The farmer puts the milk in at five in the morning. You take it out at seven. The two of you **never have to meet**. The box makes that possible. But it must be free again tomorrow, or the farmer stands there with the milk.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Which sizes? | "Doors in S, M and L." | a small parcel may use a bigger door
{hot} Which door is chosen? | "The smallest one that fits." | look at S, then M, then L
{hot} How does the customer open it? | "With a code of 6 digits." | the code must be free and hard to guess
{hot} And if somebody tries codes? | "Stop them." | count wrong codes
{hot} What if nobody comes? | "After 3 days it goes back." | an end time, and the time comes from outside
{good} Several places? | "Yes, many walls." | each wall works for itself
{warm} Payment, sending parcels? | "Not now." | leave out
::

## Draw
::state One door
s:start@0,0 | FREE:ok@1,0 | FULL:hl@3,0
s > FREE
FREE > FULL: courier puts a parcel in
FULL > FREE: right code, or taken back
::

Only two states. You do **not** need the State pattern for this, and you do not even need a field. A door is full exactly when there is a **stay** for it: this parcel, behind this door, with this code, until this time. When data belongs to neither the door nor the parcel, it is a thing of its own, as the loan in the [library](design-library.html).

::uml The classes
LockerWall:hl@0,0 | - free: Map of Size to Queue | - stays: Map of code to Stay | - wrong: int | + put(parcel): Stay | + open(code): Parcel | + takeBack(): List of Parcel
record Stay:new@1.8,0 | + parcel: Parcel | + door: Door | + code: String | + until: Time
record Door@1.4,1.7 | + number: int | + size: Size
record Parcel@2.6,1.7 | + id, customer | + size: Size
interface Notice:ok@0,1.7 | + tell(customer, text)
LockerWall *--> 0..* Stay: by code
LockerWall --> 1 Notice: tells
Stay --> 1 Door
Stay --> 1 Parcel
::

::cells Which door for a small parcel?
row S: none:dim
row M: 7:ok, 8, 9
row L: 14, 15
note: No small door is free. So the parcel gets door 7. It wastes a little space, but it arrives.
::

As in the [parking lot](design-parking-lot.html), there is one queue of free doors for each size. No search over all doors is needed.

## Name: a good code
A code of 6 digits has 1,000,000 possibilities. If 40 parcels lie in the wall, a stranger who types one code hits with a chance of 40 in 1,000,000. That is fine for one try. It is not fine for a machine that types all night.

::bars Chance to open some door, 40 parcels in the wall
1 try | 0.004 % | 0.004 | good
5 tries, then a pause | 0.02 % | 0.02 | good
17,000 tries in a night | about 50 % | 50 | hot
::

So three rules: the code comes from a **secure** random generator (not from a counter and not from the normal one), it is different from all codes in use, and after 5 wrong codes the wall takes a pause.

## Write
```java
import java.security.SecureRandom;
import java.util.*;
import java.util.function.*;

enum Size { S, M, L }
record Door(int number, Size size) { }
record Parcel(String id, String customer, Size size) { }
record Stay(Parcel parcel, Door door, String code, long until) { }

class LockerWall {
    private static final int HOURS = 72, MAX_WRONG = 5;
    private final Map<Size, Deque<Door>> free = new EnumMap<>(Size.class);
    private final Map<String, Stay> stays = new HashMap<>();        // by code
    private final LongSupplier clock;                               // hours
    private final Supplier<String> codes;
    private final BiConsumer<String, String> notice;
    private int wrong = 0;

    LockerWall(List<Door> doors, LongSupplier clock, Supplier<String> codes,
               BiConsumer<String, String> notice) {
        for (Size s : Size.values()) free.put(s, new ArrayDeque<>());
        for (Door d : doors) free.get(d.size()).add(d);
        this.clock = clock;
        this.codes = codes;
        this.notice = notice;
    }
    static Supplier<String> secureCodes() {
        SecureRandom random = new SecureRandom();
        return () -> String.format("%06d", random.nextInt(1_000_000));
    }
    Optional<Stay> put(Parcel p) {              // empty: no door is big enough and free
        Stay stay;
        synchronized (this) {
            Door door = takeDoor(p.size());
            if (door == null) return Optional.empty();
            String code = codes.get();
            while (stays.containsKey(code)) code = codes.get();
            stay = new Stay(p, door, code, clock.getAsLong() + HOURS);
            stays.put(code, stay);
        }
        String text = "door " + stay.door().number() + ", code " + stay.code();
        notice.accept(p.customer(), text);
        return Optional.of(stay);
    }
    synchronized Parcel open(String code) {
        if (wrong >= MAX_WRONG) throw new IllegalStateException("pause, call us");
        Stay stay = stays.get(code);
        if (stay == null || clock.getAsLong() >= stay.until()) {
            wrong++;
            throw new IllegalStateException("wrong code");
        }
        wrong = 0;
        clear(stay);
        return stay.parcel();
    }
    synchronized List<Parcel> takeBack() {      // the courier asks for old parcels
        List<Stay> old = stays.values().stream()
            .filter(s -> clock.getAsLong() >= s.until()).toList();
        old.forEach(this::clear);
        return old.stream().map(Stay::parcel).toList();
    }
    private void clear(Stay s) {
        stays.remove(s.code());
        free.get(s.door().size()).add(s.door());
    }
    private Door takeDoor(Size needed) {
        for (Size s : Size.values())
            if (s.compareTo(needed) >= 0 && !free.get(s).isEmpty())
                return free.get(s).poll();
        return null;
    }
}
```
```python
import secrets
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from enum import IntEnum
from threading import Lock, Thread

class Size(IntEnum):
    S = 1
    M = 2
    L = 3

@dataclass(frozen=True)
class Door:
    number: int
    size: Size

@dataclass(frozen=True)
class Parcel:
    id: str
    customer: str
    size: Size

@dataclass(frozen=True)
class Stay:
    parcel: Parcel
    door: Door
    code: str
    until: int

def secure_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"

class LockerWall:
    HOURS = 72
    MAX_WRONG = 5

    def __init__(self, doors: list[Door], clock: Callable[[], int],
                 codes: Callable[[], str], notice: Callable[[str, str], None]) -> None:
        self._free: dict[Size, deque[Door]] = {s: deque() for s in Size}
        for d in doors:
            self._free[d.size].append(d)
        self._stays: dict[str, Stay] = {}           # by code
        self._clock = clock                         # hours
        self._codes = codes
        self._notice = notice
        self._wrong = 0
        self._lock = Lock()

    def put(self, p: Parcel) -> Stay | None:        # None: no door is big enough and free
        with self._lock:
            door = self._take_door(p.size)
            if door is None:
                return None
            code = self._codes()
            while code in self._stays:
                code = self._codes()
            stay = Stay(p, door, code, self._clock() + self.HOURS)
            self._stays[code] = stay
        self._notice(p.customer, f"door {door.number}, code {code}")
        return stay

    def open(self, code: str) -> Parcel:
        with self._lock:
            if self._wrong >= self.MAX_WRONG:
                raise ValueError("pause, call us")
            stay = self._stays.get(code)
            if stay is None or self._clock() >= stay.until:
                self._wrong += 1
                raise ValueError("wrong code")
            self._wrong = 0
            self._clear(stay)
            return stay.parcel

    def take_back(self) -> list[Parcel]:            # the courier asks for old parcels
        with self._lock:
            old = [s for s in self._stays.values() if self._clock() >= s.until]
            for stay in old:
                self._clear(stay)
            return [s.parcel for s in old]

    def _clear(self, s: Stay) -> None:
        del self._stays[s.code]
        self._free[s.door.size].append(s.door)

    def _take_door(self, needed: Size) -> Door | None:
        for size in Size:
            if size >= needed and self._free[size]:
                return self._free[size].popleft()
        return None
```

The clock and the maker of codes are **handed in**. In the real wall they are the time and the secure generator. In a test they are what you like, so you can jump 80 hours ahead and know every code.

```java
long[] hour = { 0 };
Iterator<String> script = List.of("111111", "111111", "222222", "333333").iterator();
LockerWall wall = new LockerWall(
    List.of(new Door(1, Size.S), new Door(7, Size.M), new Door(14, Size.L)),
    () -> hour[0], script::next,
    (who, text) -> System.out.println("  to " + who + ": " + text));
wall.put(new Parcel("p1", "Anna", Size.S));
wall.put(new Parcel("p2", "Ben", Size.S));
wall.put(new Parcel("p3", "Cara", Size.S));
boolean fits = wall.put(new Parcel("p4", "Dev", Size.S)).isPresent();
System.out.println("fits: " + (fits ? "yes" : "no"));
System.out.println("Anna gets " + wall.open("111111").id());
hour[0] = 80;
for (Parcel p : wall.takeBack()) System.out.println(p.id() + " goes back");
for (int i = 0; i < 6; i++) {
    try { wall.open("222222"); }
    catch (IllegalStateException e) {
        if (i == 0 || i == 5) System.out.println(e.getMessage());
    }
}

List<Door> doors = new ArrayList<>();
for (int i = 0; i < 100; i++) doors.add(new Door(i, Size.M));
LockerWall big = new LockerWall(doors, () -> 0L, LockerWall.secureCodes(), (w, t) -> { });
Set<Integer> used = Collections.synchronizedSet(new HashSet<>());
Thread[] couriers = new Thread[4];
for (int c = 0; c < 4; c++) {
    couriers[c] = new Thread(() -> {
        for (int i = 0; i < 30; i++)
            big.put(new Parcel("x", "y", Size.S))
                .ifPresent(stay -> used.add(stay.door().number()));
    });
    couriers[c].start();
}
for (Thread c : couriers) c.join();
System.out.println("120 parcels, " + used.size() + " doors used");
```
```python
hour = [0]
script = iter(["111111", "111111", "222222", "333333"])
wall = LockerWall([Door(1, Size.S), Door(7, Size.M), Door(14, Size.L)],
                  lambda: hour[0], lambda: next(script),
                  lambda who, text: print(f"  to {who}: {text}"))
wall.put(Parcel("p1", "Anna", Size.S))
wall.put(Parcel("p2", "Ben", Size.S))
wall.put(Parcel("p3", "Cara", Size.S))
fits = wall.put(Parcel("p4", "Dev", Size.S))
print("fits:", "yes" if fits else "no")
print("Anna gets", wall.open("111111").id)
hour[0] = 80
for p in wall.take_back():
    print(p.id, "goes back")
for i in range(6):
    try:
        wall.open("222222")
    except ValueError as error:
        if i in (0, 5):
            print(error)

big = LockerWall([Door(i, Size.M) for i in range(100)],
                 lambda: 0, secure_code, lambda who, text: None)
used: set[int] = set()

def bring() -> None:
    for _ in range(30):
        if stay := big.put(Parcel("x", "y", Size.S)):
            used.add(stay.door.number)

couriers = [Thread(target=bring) for _ in range(4)]
for c in couriers:
    c.start()
for c in couriers:
    c.join()
print(f"120 parcels, {len(used)} doors used")
```
```text
  to Anna: door 1, code 111111
  to Ben: door 7, code 222222
  to Cara: door 14, code 333333
fits: no
Anna gets p1
p2 goes back
p3 goes back
wrong code
pause, call us
120 parcels, 100 doors used
```

Four couriers bring 120 parcels at once. There are 100 doors, and each one is used exactly once.

## Change: Anna comes in the last second
At 72 hours the courier takes old parcels back. In the same second Anna types the code. Who wins? With one lock for the wall there is always a clear answer:

::lanes Pick up and take back in the same second
x: 0, 1, 2, 3, 4
lane Anna :: 0-1 code is right:ok; 1-2 door 1 opens:ok
lane Courier :: 0-2 waits; 2-3 looks for old ones; 3-4 p1 is gone:ok
mark 2: exactly one of them gets p1
::

::useq A parcel comes and goes
Courier:actor | w: LockerWall | Anna:actor
0>1: put(p1, size S)
1>1: smallest free door, new code
1>>2: door 1, code 111111
1-->0: door 1
2: after work
2>1: open("111111")
1>1: right, and not too old
1-->2: door opens, p1
::

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Choose the wall near my flat | a class above with a map from place to wall
{good} Remind me after 2 days | a job that looks at `until` each hour, see [Task scheduler](design-task-scheduler.html)
{tcp} The door was opened, but the parcel is still inside | a sensor: the door is free only when it is closed **and** empty
{tcp} A broken door | take it out of the queue of free doors, no other code changes
{warm} Give L doors only to L parcels in December | the choice of the door becomes a rule object, see [Strategy](strategy.html)
::

## How to say it
> "A door is free or full, and full means that there is a stay: parcel, door, code and end time. For each size there is a queue of free doors, and a parcel takes the smallest size that fits. The code is six random digits from a secure generator, different from all open codes, and after five wrong tries the wall stops. The clock is handed in, so I can test what happens after three days. One lock per wall is enough."

## The official words
| They say | It means |
| **Compartment** | The official word for one door with its box |
| **Best fit** | The smallest door that is big enough |
| **Pickup code, PIN** | The number that opens the door |
| **Expiry** | The end time of a stay |
| **Brute force attack** | A machine tries one code after the other |
| **Association class** | A class that connects others, such as the stay |

!! The stay connects parcel, door, code and end time. No stay means the door is free.
!! Smallest door that fits: one queue of free doors per size.
!! Codes: secure random, never two equal ones, and a limit for wrong tries.

?? Why does the door not have a field "full"?
The same fact is already in the list of stays. If it stands in two places, the two can say different things one day.
?? Why is a code made by counting up (000001, 000002) a bad idea?
Whoever gets a code can guess the next ones and open the doors of other people. A secure random generator gives no hint.
?? What is the use of the limit for wrong codes?
One guess almost never hits. But a machine could try thousands of codes in a night and would open some door. The limit stops that.
?? How do you test "nobody comes for 3 days"?
The clock is handed in from outside. The test sets it to 80 hours and calls `takeBack`.
?? Anna types the code in the same second in which old parcels are taken back. What happens?
Both need the lock of the wall. The first one finds the parcel, the second one finds nothing. The parcel is never given to both.
