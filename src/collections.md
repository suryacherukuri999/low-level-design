title: The right container for the job
sum: List, set, map, queue, stack and priority queue: what each one is good at, what it costs, and which one the famous design questions need.
words: collections data structures list array set map hashmap dict queue deque stack heap priority queue treemap sorted linkedhashmap big o time complexity choose which
code: post twice slow
---
Half of a design question is deciding **where to keep the objects**. The language gives you about six containers. Each one answers one kind of question very fast. If you choose the right one, the code becomes short. If you choose the wrong one, you search all day.

> ex: The post office|Parcels stand on a shelf, one after the other (list). A letter box has a number, you go straight to it (map). People wait in a line, first come, first served (queue). Trays lie on a pile, you take the top one (stack). And the ambulance may drive past everybody (priority queue).

## The six containers
::cells Six ways to keep things
row List: B, A, C, A
row Set: A, B, C
row Map: 17 = Anna, 42 = Ben, 8 = Cara
row Queue: first:ok, second, third, last
row Stack: bottom, middle, top:ok
row Priority: urgent:ok, normal, can wait
note: green = the one you get next
::

::stack What each one is good at
cols: Container | Java | Python | Its best question
{tcp} List | `ArrayList` | `list` | "Give me all, in order." "Give me number 5."
{good} Set | `HashSet` | `set` | "Is it inside?"
{good} Map | `HashMap` | `dict` | "Who belongs to this key?"
{eth} Queue | `ArrayDeque` | `deque` | "Who came first?"
{eth} Stack | `ArrayDeque` | `list` | "What was the last thing?" (undo)
{warm} Priority queue | `PriorityQueue` | `heapq` | "Which one is the smallest or most urgent?"
::

Here are all of them at work in a small post office:

```java
import java.util.*;

List<String> shelf = new ArrayList<>(List.of("book", "shoes", "book"));
Set<String> kinds = new TreeSet<>(shelf);
System.out.println(shelf.size() + " parcels, " + kinds.size() + " kinds");

Map<Integer, String> boxes = new HashMap<>();
boxes.put(17, "Anna");
boxes.put(42, "Ben");
String who = boxes.getOrDefault(99, "empty");
System.out.println("box 42: " + boxes.get(42) + ", box 99: " + who);

Deque<String> line = new ArrayDeque<>();
line.addLast("Cara");
line.addLast("Dev");
System.out.println("next in line: " + line.pollFirst());

Deque<String> trays = new ArrayDeque<>();
trays.push("tray 1");
trays.push("tray 2");
System.out.println("on top: " + trays.pop());

record Letter(int priority, String text) {}
PriorityQueue<Letter> out = new PriorityQueue<>(Comparator.comparingInt(Letter::priority));
out.add(new Letter(3, "holiday card"));
out.add(new Letter(1, "medicine"));
System.out.println("send first: " + out.poll().text());
```
```python
import heapq
from collections import deque

shelf = ["book", "shoes", "book"]
kinds = set(shelf)
print(f"{len(shelf)} parcels, {len(kinds)} kinds")

boxes: dict[int, str] = {17: "Anna", 42: "Ben"}
print(f"box 42: {boxes[42]}, box 99: {boxes.get(99, 'empty')}")

line: deque[str] = deque()
line.append("Cara")
line.append("Dev")
print(f"next in line: {line.popleft()}")

trays: list[str] = []
trays.append("tray 1")
trays.append("tray 2")
print(f"on top: {trays.pop()}")

out: list[tuple[int, str]] = []
heapq.heappush(out, (3, "holiday card"))
heapq.heappush(out, (1, "medicine"))
print(f"send first: {heapq.heappop(out)[1]}")
```
```text
3 parcels, 2 kinds
box 42: Ben, box 99: empty
next in line: Cara
on top: tray 2
send first: medicine
```

## What a search costs
Interviewers want to hear how the work grows when there is more data. People write it with a big O. Read it as "about this many steps".

::stack How many steps for one million entries?
cols: Written | In words | Steps | Example
{good} O(1) | Always the same, however much there is | 1 | Look up a key in a hash map
{tcp} O(log n) | Halve the pile again and again | about 20 | Sorted map, priority queue
{warm} O(n) | Look at every entry | 1,000,000 | Search in a list
{hot} O(n × n) | For every entry, look at every entry | 1,000,000,000,000 | Search a list inside a loop
::

::plot Steps for one search when the data grows
x: entries
y: steps
xt: 0=0, 10=10, 20=20, 30=30, 40=40
yt: 0=0, 10=10, 20=20, 30=30, 40=40
line list [hot]: 0 0, 40 40
line sorted map: 1 0, 2 1, 4 2, 8 3, 16 4, 25 4.6, 40 5.3
line hash map [good]: 0 1, 40 1
::

The typical mistake looks harmless: a `contains` on a list, inside a loop.

```java
import java.util.*;

int n = 3000, steps = 0;
List<Integer> sold = new ArrayList<>();
for (int seat = 0; seat < n; seat++) {
    for (int s : sold) steps++;          // what sold.contains(seat) does inside
    sold.add(seat);
}
System.out.println("list: " + steps + " steps");
System.out.println("set: " + n + " steps");
```
```python
n = 3000
steps = 0
sold: list[int] = []
for seat in range(n):
    for s in sold:                       # what "seat in sold" does inside
        steps += 1
    sold.append(seat)
print(f"list: {steps} steps")
print(f"set: {n} steps")
```
```text
list: 4498500 steps
set: 3000 steps
```

## How a priority queue works
It is not completely sorted, that would be too much work. It only guarantees that the smallest one stands at the top. Inside, it is a tree in which every parent is smaller than its children. New things climb up, and after a removal the last one sinks down.

::tree A heap: every parent is smaller than its children
1 medicine*
  3 tax letter
    7 poster
    5 book
  4 holiday card
    9 magazine
::

For one million letters that is about 20 steps to add or to take one. Good for: the next job to run, the nearest driver, the best price.

## Two containers together
Often one question is not enough. A waiting list of a doctor needs two: "who is next?" (queue) and "is Eve already in the line?" (set). Keep both, and **change both in the same method**, so that they never tell different stories.

::uml Two containers, one guard
WaitingRoom:hl@0,0 | - line: Deque of String | - names: Set of String | + arrive(name): boolean | + next(): String
note N@1,0 | arrive() adds to both. | next() removes from both. | Nobody else can touch them.
N .. WaitingRoom
::

```java
import java.util.*;

class WaitingRoom {
    private final Deque<String> line = new ArrayDeque<>();
    private final Set<String> names = new HashSet<>();

    boolean arrive(String name) {
        if (!names.add(name)) return false;      // already waiting
        line.addLast(name);
        return true;
    }

    String next() {
        String name = line.pollFirst();
        if (name != null) names.remove(name);
        return name;
    }
}

WaitingRoom room = new WaitingRoom();
room.arrive("Eve");
room.arrive("Ben");
System.out.println(room.arrive("Eve") ? "Eve joins" : "Eve is already here");
System.out.println(room.next() + ", then " + room.next());
```
```python
from collections import deque

class WaitingRoom:
    def __init__(self) -> None:
        self._line: deque[str] = deque()
        self._names: set[str] = set()

    def arrive(self, name: str) -> bool:
        if name in self._names:                  # already waiting
            return False
        self._names.add(name)
        self._line.append(name)
        return True

    def next(self) -> str | None:
        if not self._line:
            return None
        name = self._line.popleft()
        self._names.remove(name)
        return name

room = WaitingRoom()
room.arrive("Eve")
room.arrive("Ben")
print("Eve joins" if room.arrive("Eve") else "Eve is already here")
print(f"{room.next()}, then {room.next()}")
```
```text
Eve is already here
Eve, then Ben
```

## Which question needs which container?
::stack Famous design questions and their containers
cols: Question | Container | Why
{plain} [Parking lot](design-parking-lot.html) | Map: size → queue of free places | Next free place without a search
{plain} [LRU cache](design-lru-cache.html) | Map + linked list | Find by key, and move to the front
{plain} [Task scheduler](design-task-scheduler.html) | Priority queue by time | Which job is next?
{plain} [Stock exchange](design-stock-exchange.html) | Sorted map or priority queue by price | Best price first
{plain} [Autocomplete](design-autocomplete.html) | Tree of letters (trie) | All words with this beginning
{plain} [Text editor undo](command.html) | Stack | The last action first
::

::activity Choose in ten seconds
s:start@0,0
Do you look it up by a key?:d@1,0 | Map:ok@2,0
Only "is it inside"?:d@1,1 | Set:ok@2,1
Smallest or most urgent first?:d@1,2 | Priority queue:ok@2,2
First come, first served?:d@1,3 | Queue:ok@2,3
List@1,4
s > Do you look it up by a key?
Do you look it up by a key? > Map: yes
Do you look it up by a key? > Only "is it inside"?: no
Only "is it inside"? > Set: yes
Only "is it inside"? > Smallest or most urgent first?: no
Smallest or most urgent first? > Priority queue: yes
Smallest or most urgent first? > First come, first served?: no
First come, first served? > Queue: yes
First come, first served? > List: no
::

> tip: Say the question, then the container|"The parking lot asks all the time: which place is free for a small car? So I keep a map from size to a queue of free places." One sentence, and the interviewer sees that you think before you type.

## The official words
| They say | It means |
| **Data structure** | A way to keep data, so that one kind of question is quick |
| **Time complexity** | How the number of steps grows with the data, written with O(...) |
| **FIFO, LIFO** | First in, first out: a queue. Last in, first out: a stack |
| **TreeMap** | Java's sorted map: the next larger or smaller key is found quickly |
| **LinkedHashMap** | A hash map that also remembers the order of arrival |

!! I look at the question that is asked most often and pick the container that answers it in one step.
!! A search in a list inside a loop is n times n. A hash set makes it n.
!! If I keep two containers for the same things, they live in one class and are changed in the same method.

?? Which container answers "is it inside?" in one step?
A set. For "which value belongs to this key?" it is a map.
?? What is the difference between a queue and a stack?
A queue gives back the first thing that came in, a stack gives back the last one.
?? What does O(log n) mean in simple words?
With each step half of the rest falls away. For a million entries that is about 20 steps.
?? Is a priority queue completely sorted inside?
No. Only the smallest element is certain to be at the top. That is enough for "take the next one" and cheaper than sorting.
?? Why do you sometimes keep the same things in two containers?
Because two different questions must be fast. Then both containers must be changed together, inside one class.
