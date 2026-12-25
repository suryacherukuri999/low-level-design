title: Flyweight: share what is the same
sum: A million small objects that would not fit into memory, and the trick of splitting what is shared from what is not.
words: flyweight pattern memory share intrinsic extrinsic state cache immutable string pool integer cache interning factory many objects optimisation
code: pins pool
---
Sometimes a program needs a huge number of small objects: the pins on a map, the letters in a document, the trees in a game. If each one carries everything it needs, the memory is full. A **flyweight** (the lightest class in boxing) makes the objects light by **sharing the part that is the same for many**.

> ex: Stamps in a post office|A clerk writes "RECEIVED" on ten thousand letters. Writing it by hand every time is heavy work. So there is one stamp. The stamp is always the same and is shared. Only the place where it lands is different on each letter.

## The problem: the same picture, a hundred thousand times
A map shows 100,000 pins: cafés, chargers and toilets. Each pin has a position and a small picture. A picture needs about 20 kB.

::uml Every pin carries its own copy
Pin:bad@0,0 | - x: int | - y: int | - name: String | - picture: byte[20000]
::

::bars Memory for 100,000 pins (picture 20 kB, position and arrow together 16 bytes)
Each pin has its own picture | about 2,000 MB | 2000 | hot
Three shared pictures | about 1.6 MB | 1.6 | good
::

100,000 × 20 kB is 2,000 MB. But there are only **three** different pictures! Share them, and what remains is 100,000 × 16 bytes, about 1.6 MB. (Real objects need a few more bytes, but the picture is what fills the memory.)

## The idea: split each object in two
Ask for every field: *is it the same for many objects, or different for each one?*

::stack Two kinds of fields
cols: | Shared part | Own part
{eth} Name in the book | *intrinsic* state (belongs to the kind) | *extrinsic* state (comes from outside)
{good} In our map | Picture, colour, kind | x and y
{hot} Rule | Must **never change** | May change, it is private
{warm} How many objects | 3 | 100,000
::

::uml A light pin points to a heavy, shared kind
Pin@0,0 | - x: int | - y: int | + draw(): String
record PinKind:hl@1.7,0 | + name: String | + picture: byte[]
PinKinds:new@1.7,1 | - known: Map | + get(name): PinKind
Pin 100,000 o--> 3 PinKind: shares
PinKinds 1 --> 3 PinKind: makes each one once
::

There is always a little helper, here `PinKinds`, that makes each shared object **once** and gives out the same one afterwards. It is a [factory](factory-method.html) with a memory.

```java
import java.util.*;

record PinKind(String name, byte[] picture) {
    String drawAt(int x, int y) { return name + " at " + x + "," + y; }
}

class PinKinds {                                          // factory with a memory
    private final Map<String, PinKind> known = new HashMap<>();
    PinKind get(String name) {
        return known.computeIfAbsent(name, n -> new PinKind(n, new byte[20_000]));
    }
    int made() { return known.size(); }
}

record Pin(int x, int y, PinKind kind) {
    String draw() { return kind.drawAt(x, y); }           // own part is handed in
}

PinKinds kinds = new PinKinds();
String[] names = {"cafe", "charger", "toilet"};
List<Pin> pins = new ArrayList<>();
for (int i = 0; i < 100_000; i++) {
    pins.add(new Pin(i % 1000, i / 1000, kinds.get(names[i % 3])));
}
System.out.println(pins.size() + " pins, " + kinds.made() + " pictures");
System.out.println(pins.get(4).draw());
System.out.println(pins.get(4).kind() == pins.get(7).kind());
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class PinKind:
    name: str
    picture: bytes

    def draw_at(self, x: int, y: int) -> str:
        return f"{self.name} at {x},{y}"

class PinKinds:  # factory with a memory
    def __init__(self) -> None:
        self._known: dict[str, PinKind] = {}

    def get(self, name: str) -> PinKind:
        if name not in self._known:
            self._known[name] = PinKind(name, bytes(20_000))
        return self._known[name]

    def made(self) -> int:
        return len(self._known)

@dataclass(frozen=True, slots=True)
class Pin:
    x: int
    y: int
    kind: PinKind

    def draw(self) -> str:
        return self.kind.draw_at(self.x, self.y)  # own part is handed in

kinds = PinKinds()
names = ("cafe", "charger", "toilet")
pins = [Pin(i % 1000, i // 1000, kinds.get(names[i % 3])) for i in range(100_000)]
print(f"{len(pins)} pins, {kinds.made()} pictures")
print(pins[4].draw())
print(str(pins[4].kind is pins[7].kind).lower())
```
```text
100000 pins, 3 pictures
charger at 4,0
true
```

::flow Many light things, few heavy ones
pin 1:s@0,0 | pin 2:s@0,1 | pin 3:s@0,2 | pin 4:s@0,3
cafe picture:hl@2,0 | charger picture:hl@2,1.5 | toilet picture:hl@2,3
pin 1 > cafe picture
pin 2 > charger picture
pin 3 > toilet picture
pin 4 > cafe picture
::

::useq The first question makes it, all others get the same one
You:actor | kinds: PinKinds | k: PinKind
0>1: get("cafe")
new 1>2: create, 20 kB
1-->0: k
0>1: get("cafe")
1: I know this one
1-->0: the same k
::

## Shared means: never change it
If somebody paints the café picture red for one pin, **all** cafés become red. So the shared part must be immutable: no setters, all fields final. This is also what makes it safe with several threads.

::uml What happens when a shared thing can be changed
object p1: Pin@0,0 | x = 4
object p2: Pin@2,0 | x = 7
object cafe: PinKind:bad@1,1 | colour = red
p1: Pin --> cafe: PinKind: wanted red
p2: Pin --> cafe: PinKind: is red now, too
::

## You have met it already
Your language shares small things behind your back:

```java
Integer a = 100, b = 100;
System.out.println("100 shared: " + (a == b));            // Java keeps -128 to 127

String s = "map", t = "map";
System.out.println("texts shared: " + (s == t));          // equal texts in the code
System.out.println("new text shared: " + (s == new String("map")));
```
```python
a = int("100")
b = int("100")
print("100 shared:", str(a is b).lower())  # CPython keeps small numbers, -5 to 256

s = "map"
t = "map"
print("texts shared:", str(s is t).lower())  # equal texts in the code
print("new text shared:", str(s is "".join(["m", "a", "p"])).lower())
```
```text
100 shared: true
texts shared: true
new text shared: false
```

> warn: Never compare with == or is because of this|It works for 100 and fails for 1000. Compare the content: `equals` in Java, `==` in Python. See [Equality](equality.html).

## Is it a cache? A pool? A singleton?
::stack Three things that also share
cols: | What is shared | Difference
{good} Flyweight | One object used by many at the same time | It never changes
{eth} Cache | Answers of slow questions | Old ones may be thrown away
{warm} Pool, such as [thread pool](thread-pool.html) | Objects used by one after the other | You borrow one and give it back
{plain} [Singleton](singleton.html) | One object for all | Flyweights are several: one for each kind
::

## When is it worth it?
All of these must be true: there are **very many** objects, they have a **big equal part**, and memory is really a problem. For 200 pins it is nonsense. First measure, then share.

In interviews it appears in small corners: chess pieces (32 figures share 12 pictures), letters in a text editor, seats that share a seat type. One sentence is enough: "All economy seats share one `SeatType` object."

## The official words
| They say | It means |
| **Interning** | The language keeps only one shared copy of equal texts |
| **Memory footprint** | How much memory a program needs |
| **Reference** | The small arrow from a pin to the shared picture |
| **Thread-safe** | Many threads can use the shared picture, because nobody changes it |
| **Optimisation** | Making it faster or smaller. Measure first |

!! A flyweight splits an object into a shared part and an own part.
!! The shared part must never change, because many use the same one.
!! It is worth it only with very many objects and a big equal part.

?? What is the shared part of a map pin and what is its own part?
Shared: the picture and the kind. Own: the position.
?? Why must the shared part be immutable?
A change for one would be a change for all who share it.
?? What is the job of the helper `PinKinds`?
It makes each kind only once and then always gives out the same object.
?? How many pictures exist for 100,000 pins of three kinds?
Three.
?? How does a flyweight differ from an object in a pool?
A flyweight is used by many at the same time and never changes. A pooled object is borrowed by one and then given back.
