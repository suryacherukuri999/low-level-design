title: Proxy: somebody stands in front of the real one
sum: A stand-in with the same methods that remembers answers, checks rights or loads the heavy thing only when needed.
words: proxy pattern virtual proxy protection proxy caching proxy remote proxy lazy loading access control surrogate placeholder decorator difference dynamic proxy
code: cache lazy
---
A **proxy** is an object that stands in front of another object and has **exactly the same methods**. The caller thinks it talks to the real one. The proxy decides: pass the call on, answer it itself, or refuse it. The word means "somebody who acts for you".

> ex: The assistant of the head teacher|You ask a question at the office. If the answer is on the noticeboard, the assistant tells you at once. If you are not a parent, the assistant says no. Only sometimes the assistant opens the door and asks the head teacher. For you it is the same question at the same desk.

## The problem: slow, and always the same question
A map program loads small square pictures, called tiles. One tile takes a second, because it comes from the network. When you move the map a little, it asks for nearly the same tiles again.

::uml Same plug in front and behind
MapView@0,0 | + show(x, y)
interface TileSource@1.4,0 | + tile(x, y): String
CachingTiles:new@0.8,1 | - inner: TileSource | - known: Map | + tile(x, y): String
NetTiles@2.1,1 | + tile(x, y): String
MapView --> TileSource
CachingTiles ..|> TileSource
NetTiles ..|> TileSource
CachingTiles o--> TileSource: inner
::

```java
import java.util.*;

interface TileSource { String tile(int x, int y); }

class NetTiles implements TileSource {
    static int trips = 0;
    @Override public String tile(int x, int y) {
        trips++;                                          // one second on the network
        return "tile " + x + "/" + y;
    }
}

class CachingTiles implements TileSource {
    private final TileSource inner;
    private final Map<List<Integer>, String> known = new HashMap<>();
    CachingTiles(TileSource inner) { this.inner = inner; }

    @Override public String tile(int x, int y) {
        return known.computeIfAbsent(List.of(x, y), k -> inner.tile(x, y));
    }
}

class MapView {
    private final TileSource source;
    MapView(TileSource source) { this.source = source; }
    void show(int fromX, int toX) {
        for (int x = fromX; x <= toX; x++) source.tile(x, 5);
    }
}

MapView view = new MapView(new CachingTiles(new NetTiles()));
view.show(1, 4);
System.out.println("first look: " + NetTiles.trips + " trips");
view.show(2, 5);
System.out.println("moved a little: " + NetTiles.trips + " trips");
```
```python
from abc import ABC, abstractmethod

class TileSource(ABC):
    @abstractmethod
    def tile(self, x: int, y: int) -> str: ...

class NetTiles(TileSource):
    trips = 0

    def tile(self, x: int, y: int) -> str:
        NetTiles.trips += 1  # one second on the network
        return f"tile {x}/{y}"

class CachingTiles(TileSource):
    def __init__(self, inner: TileSource) -> None:
        self._inner = inner
        self._known: dict[tuple[int, int], str] = {}

    def tile(self, x: int, y: int) -> str:
        if (x, y) not in self._known:
            self._known[(x, y)] = self._inner.tile(x, y)
        return self._known[(x, y)]

class MapView:
    def __init__(self, source: TileSource) -> None:
        self._source = source

    def show(self, from_x: int, to_x: int) -> None:
        for x in range(from_x, to_x + 1):
            self._source.tile(x, 5)

view = MapView(CachingTiles(NetTiles()))
view.show(1, 4)
print(f"first look: {NetTiles.trips} trips")
view.show(2, 5)
print(f"moved a little: {NetTiles.trips} trips")
```
```text
first look: 4 trips
moved a little: 5 trips
```

::cells Only one new tile has to travel
row First look: 1:hot, 2:hot, 3:hot, 4:hot, :gap
row Moved: :gap, 2:ok, 3:ok, 4:ok, 5:hot
note: red = one second on the network, green = from memory
::

::useq The view does not notice who answers
v: MapView | p: CachingTiles | n: NetTiles
0>1: tile(5, 5)
1>2: tile(5, 5)
2-->1: picture, 1 second
1-->0: picture
0>1: tile(4, 5)
1: already known
1-->0: picture, at once
::

## Four kinds of proxies
The plug is always the same. What differs is the reason why somebody stands in front.

::stack Four reasons to stand in front
cols: Name | What it does | Example
{good} Caching proxy | Remembers answers | Map tiles, exchange rates
{hot} Protection proxy | Checks who may do it | Only a manager may delete
{warm} Virtual proxy | Makes the heavy object as late as possible | A big photo, loaded when you click
{eth} Remote proxy | The real one is on another computer | Calling a service as if it were a normal object
::

## Late and guarded
The second example has two proxies. One loads a large photo only when somebody really looks at it. One lets only certain people in.

```java
interface Photo { String title(); String show(String user); }

class BigPhoto implements Photo {
    private final String file;
    BigPhoto(String file) {
        this.file = file;
        System.out.println("(loading 40 MB of " + file + ")");
    }
    @Override public String title() { return file; }
    @Override public String show(String user) { return "picture of " + file; }
}

class LazyPhoto implements Photo {                         // virtual proxy
    private final String file;
    private Photo real;                                    // not there yet
    LazyPhoto(String file) { this.file = file; }
    @Override public String title() { return file; }       // needs no loading
    @Override public String show(String user) {
        if (real == null) real = new BigPhoto(file);
        return real.show(user);
    }
}

class PrivatePhoto implements Photo {                      // protection proxy
    private final Photo inner;
    private final String owner;
    PrivatePhoto(Photo inner, String owner) { this.inner = inner; this.owner = owner; }
    @Override public String title() { return inner.title(); }
    @Override public String show(String user) {
        return user.equals(owner) ? inner.show(user) : "this photo is private";
    }
}

Photo beach = new PrivatePhoto(new LazyPhoto("beach"), "Anna");
System.out.println(beach.title());
System.out.println(beach.show("Ben"));
System.out.println(beach.show("Anna"));
System.out.println(beach.show("Anna"));
```
```python
from abc import ABC, abstractmethod

class Photo(ABC):
    @abstractmethod
    def title(self) -> str: ...

    @abstractmethod
    def show(self, user: str) -> str: ...

class BigPhoto(Photo):
    def __init__(self, file: str) -> None:
        self._file = file
        print(f"(loading 40 MB of {file})")

    def title(self) -> str:
        return self._file

    def show(self, user: str) -> str:
        return f"picture of {self._file}"

class LazyPhoto(Photo):  # virtual proxy
    def __init__(self, file: str) -> None:
        self._file = file
        self._real: Photo | None = None  # not there yet

    def title(self) -> str:
        return self._file  # needs no loading

    def show(self, user: str) -> str:
        if self._real is None:
            self._real = BigPhoto(self._file)
        return self._real.show(user)

class PrivatePhoto(Photo):  # protection proxy
    def __init__(self, inner: Photo, owner: str) -> None:
        self._inner = inner
        self._owner = owner

    def title(self) -> str:
        return self._inner.title()

    def show(self, user: str) -> str:
        return self._inner.show(user) if user == self._owner else "this photo is private"

beach: Photo = PrivatePhoto(LazyPhoto("beach"), "Anna")
print(beach.title())
print(beach.show("Ben"))
print(beach.show("Anna"))
print(beach.show("Anna"))
```
```text
beach
this photo is private
(loading 40 MB of beach)
picture of beach
picture of beach
```

::uml After the first look of Ben: the big photo does not exist yet
object beach: PrivatePhoto:hl@0,0 | owner = "Anna"
object l: LazyPhoto:new@1.5,0 | file = "beach" | real = null
object b: BigPhoto:dim@3,0 | 40 MB, not there yet
beach: PrivatePhoto --> l: LazyPhoto: inner
l: LazyPhoto --> b: BigPhoto: later
::

Read the output slowly. The title cost nothing. Ben was refused, and because of that nothing was loaded. The photo was loaded once, at Anna's first look.

::activity What happens at show()
s:start@0,0 | owner?:d@1,0 | loaded?:d@2,0 | Show it:ok@3,0
f:end@0,1 | Say no:bad@1,1 | Load 40 MB:hl@2,1 | e:end@3,1
s > owner?
owner? > Say no: [no]
owner? > loaded?: [yes]
loaded? > Load 40 MB: [no]
loaded? > Show it: [yes]
Load 40 MB > Show it
Show it > e
Say no > f
::

## Proxy or decorator?
The drawing is the same: same interface, one object inside. The difference is the **reason**, and often **who makes the inner object**.

::stack The favourite interview question
cols: | Decorator | Proxy
{eth} Reason | Add something to the result | Control the way to the object
{good} Calls the inner one | Always | Not always: cache, "no", later
{tcp} Inner object | Comes from outside | Often made by the proxy itself
{warm} How many layers | Many, freely mixed | Usually one
::

## The price
- A cache can be **old**: the map changed, but the proxy still shows yesterday's tile. Decide how long an answer is valid.
- A virtual proxy moves the waiting to a surprising moment: the first click is slow.
- With several threads, two may load the photo at the same time. Then `show` needs a lock.

In real frameworks you use proxies without seeing them: in Spring, a method marked `@Transactional` is called through a generated proxy that starts and ends the transaction. Python programs often use `functools.lru_cache` to put a cache in front of a function.

> tip: In design questions|"In front of the real `RateSource` I put a caching proxy with the same interface, so the rest of the code does not change." This is an easy and strong answer to "the outside service is slow, what do you do?".

## The official words
| They say | It means |
| **Surrogate, placeholder** | Other words for the stand-in |
| **Real subject** | The object behind the proxy, such as `NetTiles` |
| **Access control** | Checking who may do something |
| **Cache invalidation** | Throwing old answers away at the right time |
| **TTL (time to live)** | How long a remembered answer is valid |
| **Dynamic proxy** | A proxy that is made by a framework while the program runs |

!! A proxy has the same methods as the real object and stands in front of it.
!! It can remember, refuse, or make the real object as late as possible.
!! A decorator adds to the result. A proxy decides whether and when the real one is asked.

?? What does the caller notice of a proxy?
Nothing. The proxy has the same interface as the real object.
?? Name three kinds of proxies.
Caching, protection and virtual (lazy loading). A remote proxy is a fourth one.
?? Why did asking for the title not load the photo?
The proxy knows the title itself and only makes the real photo when somebody wants to see it.
?? How do proxy and decorator differ?
A decorator always passes the call on and adds something. A proxy controls whether and when the real object is asked.
?? What is the danger of a caching proxy?
Its answers can be out of date, so you must decide how long they are valid.
