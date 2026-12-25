title: Design an LRU cache
sum: A small, fast store that throws out what nobody has used for the longest time. Two structures work together, so that every step takes the same short time.
words: LRU cache least recently used hash map doubly linked list O(1) eviction capacity LinkedHashMap OrderedDict lock shards low level design
code: lru short
---
A **cache** is a small, fast store in front of something slow, for example a database. It has little room. When it is full and something new comes, one thing must go. **LRU** means *least recently used*: throw out the thing that was not used for the longest time. This is one of the most asked questions of all, because it mixes data structures, clean classes and threads.

> ex: A small desk|Your desk has room for three books, the others stand in the cellar. Each time you use a book, you put it on the **left** side of the desk. The books you do not use slide to the right. When you bring a new book and the desk is full, the book at the far right goes back to the cellar. You never think about it, the order does the work.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} How much room? | "A fixed number of entries." | count entries, not bytes
{hot} Does reading count as using? | "Yes." | `get` changes the order too
{good} Same key again? | "New value, and it counts as used." | update, do not add
{hot} How fast? | "Both `get` and `put` in O(1)." | no searching, no sorting
{tcp} Several threads? | "Yes." | a lock, also for `get`
{warm} Must entries expire after some time? | "Maybe later." | leave out
::

**O(1)** means: the time does not grow when the cache grows. With ten entries or ten million, it is the same few steps.

## Name: which structure can do this?
We need two things: *find* an entry by its key, and *know the oldest*. Try the obvious ones first, aloud:

::stack Four ideas
cols: idea | find a key | move to the front | find the oldest
{hot} List only | walk through all | easy | easy, at the end
{hot} Map only | O(1) | there is no order | impossible
{warm} Map with "last used" times | O(1) | O(1), new time | walk through all times
{good} Map **and** chain | O(1) | O(1) | O(1), at the end
::

The answer is both together. The **map** finds the entry, the **chain** keeps the order. The map does not hold the value itself, it points into the chain.

::uml The map points into the chain
object index:hl@0,1.2 | C: points to C | B: points to B | A: points to A
object front:dim@0,0
object C:ok@1.2,0 | value 3
object B@2.4,0 | value 2
object A:bad@3.6,0 | value 1, oldest
object back:dim@3.6,1.2
front <--> C
C <--> B
B <--> A
A <--> back
index --> C
index --> B
index --> A
::

Why must the chain go in **both** directions? To take an entry out of the middle, its two neighbours must be joined. So the entry has to know both.

## Draw
::uml The classes
LruCache:hl@0,0 | - room: int | - index: Map of key to Entry | - front: Entry | - back: Entry | + get(key): value or nothing | + put(key, value) | - unlink(entry) | - toFront(entry)
Entry:new@2,0 | + key | + value | + newer: Entry | + older: Entry
note N1@2,1.3 | front and back are empty | entries that never leave
LruCache *--> 0..* Entry
N1 .. Entry
::

`front` and `back` are **guards**: two empty entries that always stay at the ends. Because of them every real entry has two neighbours, and you need no special case for "the first" or "the last". Say this in the interview, it saves many `if` lines.

::cells get("A") with room for three
row before: front:dim, C, B, A:hot, back:dim
row take out: front:dim, C, B, back:dim, :gap, A:hot
row at the front: front:dim, A:ok, C, B, back:dim
note: Two small steps: unlink joins the neighbours, toFront puts the entry behind the front guard.
::

::activity put(key, value)
s:start@0,0 | key there?:d@1,0 | new value, unlink@2.4,0 | to the front:ok@3.8,0
full?:d@1,1.2 | drop the oldest:bad@2.4,1.2 | make an entry@3.8,1.2
s > key there?
key there? > new value, unlink: yes
new value, unlink > to the front
key there? > full?: no
full? > drop the oldest: yes
drop the oldest > make an entry
full? > make an entry: no
make an entry > to the front
::

## Write
`K` and `V` stand for the type of the key and the type of the value. Whoever uses the cache fills them in, for example with a text and a number. A class with such open places is called **generic**.

```java
import java.util.*;

class LruCache<K, V> {
    private static class Entry<K, V> {
        final K key;
        V value;
        Entry<K, V> newer, older;
        Entry(K key, V value) { this.key = key; this.value = value; }
    }
    private final int room;
    private final Map<K, Entry<K, V>> index = new HashMap<>();
    private final Entry<K, V> front = new Entry<>(null, null);   // guard
    private final Entry<K, V> back = new Entry<>(null, null);    // guard

    LruCache(int room) {
        if (room < 1) throw new IllegalArgumentException("room for at least one");
        this.room = room;
        front.older = back;
        back.newer = front;
    }
    synchronized Optional<V> get(K key) {
        Entry<K, V> e = index.get(key);
        if (e == null) return Optional.empty();
        unlink(e);
        toFront(e);                                       // reading counts as using
        return Optional.of(e.value);
    }
    synchronized void put(K key, V value) {
        Entry<K, V> e = index.get(key);
        if (e != null) {
            e.value = value;
            unlink(e);
        } else {
            if (index.size() == room) {
                Entry<K, V> oldest = back.newer;
                unlink(oldest);
                index.remove(oldest.key);                 // that is why it knows its key
            }
            e = new Entry<>(key, value);
            index.put(key, e);
        }
        toFront(e);
    }
    private void unlink(Entry<K, V> e) {
        e.newer.older = e.older;
        e.older.newer = e.newer;
    }
    private void toFront(Entry<K, V> e) {
        e.newer = front;
        e.older = front.older;
        front.older.newer = e;
        front.older = e;
    }
    @Override public synchronized String toString() {
        StringJoiner text = new StringJoiner(" ");
        for (Entry<K, V> e = front.older; e != back; e = e.older)
            text.add(e.key + "=" + e.value);
        return text.toString();
    }
}

LruCache<String, Integer> cache = new LruCache<>(3);
cache.put("A", 1);
cache.put("B", 2);
cache.put("C", 3);
System.out.println(cache);
System.out.println("get A: " + cache.get("A").orElse(-1) + ", now " + cache);
cache.put("D", 4);
System.out.println("put D: " + cache);
System.out.println("get B: " + cache.get("B").orElse(-1));
cache.put("C", 30);
System.out.println("put C: " + cache);
```
```python
from threading import Lock
from typing import Generic, TypeVar

K = TypeVar("K")
V = TypeVar("V")

class Entry(Generic[K, V]):
    newer: "Entry[K, V]"
    older: "Entry[K, V]"

    def __init__(self, key: K, value: V) -> None:
        self.key = key
        self.value = value

class LruCache(Generic[K, V]):
    def __init__(self, room: int) -> None:
        if room < 1:
            raise ValueError("room for at least one")
        self._room = room
        self._index: dict[K, Entry[K, V]] = {}
        self._front: Entry = Entry(None, None)  # guard
        self._back: Entry = Entry(None, None)  # guard
        self._front.older = self._back
        self._back.newer = self._front
        self._lock = Lock()

    def get(self, key: K) -> V | None:
        with self._lock:
            e = self._index.get(key)
            if e is None:
                return None
            self._unlink(e)
            self._to_front(e)  # reading counts as using
            return e.value

    def put(self, key: K, value: V) -> None:
        with self._lock:
            e = self._index.get(key)
            if e is not None:
                e.value = value
                self._unlink(e)
            else:
                if len(self._index) == self._room:
                    oldest = self._back.newer
                    self._unlink(oldest)
                    del self._index[oldest.key]  # that is why it knows its key
                e = Entry(key, value)
                self._index[key] = e
            self._to_front(e)

    def _unlink(self, e: Entry[K, V]) -> None:
        e.newer.older = e.older
        e.older.newer = e.newer

    def _to_front(self, e: Entry[K, V]) -> None:
        e.newer = self._front
        e.older = self._front.older
        self._front.older.newer = e
        self._front.older = e

    def __str__(self) -> str:
        with self._lock:
            parts, e = [], self._front.older
            while e is not self._back:
                parts.append(f"{e.key}={e.value}")
                e = e.older
            return " ".join(parts)

cache: LruCache[str, int] = LruCache(3)
cache.put("A", 1)
cache.put("B", 2)
cache.put("C", 3)
print(cache)
print(f"get A: {cache.get('A')}, now {cache}")
cache.put("D", 4)
print(f"put D: {cache}")
print(f"get B: {cache.get('B') or -1}")
cache.put("C", 30)
print(f"put C: {cache}")
```
```text
C=3 B=2 A=1
get A: 1, now A=1 C=3 B=2
put D: D=4 A=1 C=3
get B: -1
put C: C=30 D=4 A=1
```

Because A was read, it was safe. B was the oldest and had to go.

## The short way
Both languages have this ready. Ask: "May I use the ready class, or shall I build it?" Most interviewers want to see the long version, but they like that you know the short one.

```java
import java.util.*;

class ShortLru<K, V> extends LinkedHashMap<K, V> {
    private final int room;
    ShortLru(int room) {
        super(16, 0.75f, true);                           // true = order by use
        this.room = room;
    }
    @Override protected boolean removeEldestEntry(Map.Entry<K, V> oldest) {
        return size() > room;
    }
}

Map<String, Integer> cache = new ShortLru<>(2);
cache.put("A", 1);
cache.put("B", 2);
cache.get("A");
cache.put("C", 3);
System.out.println(List.copyOf(cache.keySet()));
```
```python
from collections import OrderedDict

class ShortLru:
    def __init__(self, room: int) -> None:
        self._room = room
        self._data: OrderedDict[str, int] = OrderedDict()

    def get(self, key: str) -> int | None:
        if key in self._data:
            self._data.move_to_end(key)
        return self._data.get(key)

    def put(self, key: str, value: int) -> None:
        self._data[key] = value
        self._data.move_to_end(key)
        if len(self._data) > self._room:
            self._data.popitem(last=False)  # the oldest

    def keys(self) -> list[str]:
        return list(self._data)

cache = ShortLru(2)
cache.put("A", 1)
cache.put("B", 2)
cache.get("A")
cache.put("C", 3)
print(f"[{', '.join(cache.keys())}]")
```
```text
[A, C]
```

## Change: threads
Here is the trap: `get` **also writes**. It moves the entry. Two threads that only "read" can break the chain. So a lock for writers only does not help, `get` needs the same lock as `put`.

One lock is right and simple. If the interviewer says "a hundred threads wait for this lock", cut the cache into parts:

::flow Four small caches instead of one
key:c@0,1 | which part?:hl@1.4,1 | part 0:s@3,0
part 1:s@3,0.7 | part 2:s@3,1.4 | part 3:s@3,2.1
key > which part?: hash
which part? > part 0
which part? > part 1
which part? > part 2
which part? > part 3
::

Each part is a small `LruCache` with its own lock. Threads with keys in different parts do not wait for each other. The price: "the oldest" is now the oldest *of its part*, not of the whole cache. That is nearly always fine.

## Change: new wishes
::stack What else the interviewer may ask
cols: new wish | what changes
{good} Entries expire after 10 minutes | an entry gets `validUntil`, `get` checks it. The clock comes from outside, so that you can test it
{tcp} Another rule: least **often** used | the rule becomes an interface (`used`, `chooseVictim`), see [Strategy](strategy.html)
{tcp} Count hits and misses | two counters inside `get`
{tcp} Big and small values | count the size instead of the number, drop old ones until it fits
::

## How to say it
> "I need to find by key and to know the oldest, both in O(1). A map finds the entry, a doubly linked chain keeps the order. Each use moves the entry to the front, and when the cache is full the entry at the back goes. Two guard entries save the special cases. `get` also changes the order, so both methods take the lock."

## The official words
| They say | It means |
| **Eviction** | Throwing out an entry because the cache is full |
| **Capacity** | How many entries fit in |
| **Doubly linked list** | The chain in which each entry knows both neighbours |
| **Sentinel, dummy node** | The official names for the two guards |
| **Cache hit, cache miss** | The key is there, or it is not |
| **Sharding, lock striping** | Several parts, each with its own lock |
| **TTL (time to live)** | How long an entry stays valid |

!! Map for finding, chain for the order. Only together are all steps O(1).
!! Two guards at the ends mean: no special case for first and last.
!! Reading changes the order, so get needs the lock as well.

?? Why is a map alone not enough?
It finds a key at once, but it does not know which entry was used least recently.
?? Why does an entry store its key, although the map already has it?
When the oldest entry is dropped, you come from the chain. You need its key to remove it from the map.
?? Why is the chain linked in both directions?
To take an entry out of the middle you must join its two neighbours, so it has to know both.
?? Two threads only call get. Can something go wrong?
Yes. get moves the entry to the front, so both change the chain at the same time. It needs the lock.
?? What do you win and lose if you cut the cache into four parts?
Threads wait less, because each part has its own lock. But the dropped entry is only the oldest of its part.
