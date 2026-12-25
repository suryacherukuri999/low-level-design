title: Design a network for work contacts
sum: Who knows whom, how many steps lie between two people, and what each viewer may see of a profile.
words: linkedin professional network connection request profile degree of separation breadth first search bfs privacy visibility builder notification low level design
code: work work work
---
Here people have a profile with their work, connect with others, and look for somebody who can help. You know this idea from LinkedIn. Posts, likes and the news page work as in the [social network](design-social-network.html). So this lesson looks at the three things that are different: **requests with a life of their own, distance, and visibility**.

> ex: Who knows a plumber?|You need a plumber and know none. Your neighbour is no plumber either, but has a cousin who is one. The cousin is two steps away from you: you, the neighbour, the cousin. You would not call a stranger, but "I live next door to your cousin" is a good beginning. This is what a network of contacts is good for.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} How do two people connect? | "One asks with a short note, the other says yes or no." | a request with a state
{good} May I ask again after a no? | "Not the same person." | the request must be kept
{hot} What does "2nd" beside a name mean? | "A contact of your contact." | count the steps between two people
{hot} Who sees my email address? | "Only your contacts. The headline is for all." | each field says who may see it
{good} How do I find people? | "By name or skill, near ones first." | search, then sort by distance
{warm} Jobs, companies, messages? | "Leave them out." | name them, go on
::

## Draw: a request is an object
In the social network a request was only a name in a set. Here it carries a **note**, a state, and it must be remembered after a "no". Then it deserves a class.

::state The life of a request
s:start@0,0 | PENDING:hl@1.2,0.8 | ACCEPTED:ok@3,0 | DECLINED@3,0.8 | WITHDRAWN:dim@3,1.6
s > PENDING: Anna asks
PENDING > ACCEPTED: Ben, yes
PENDING > DECLINED: Ben, no
PENDING > WITHDRAWN: Anna takes it back
::

Only PENDING can change. That is one `if` in one place, and it solves a famous race: Ben clicks "yes" on the phone and on the laptop. The second click finds ACCEPTED and does nothing.

::uml The classes
WorkNetwork:hl@0,0.7 | - profiles: Map | - contacts: Map of name to Set | - requests: Map | + ask(from, to, note) | + answer(from, to, yes) | + rings(from): Map | + view(who, name): List | + find(who, filter): List
Request:new@1.8,0 | + from, to, note | - status: Status | + close(end): boolean
Profile@1.8,1.2 | + name | - fields: Map | + set(field, text, upTo)
record Field:ok@3.1,1.2 | + text | + upTo: int
WorkNetwork *--> 0..* Request
WorkNetwork *--> 0..* Profile
Profile *--> 1..* Field
::

## Draw: how far is it to Eve?
Think of a stone in the water. Ring 1 are your contacts. Ring 2 are their contacts whom you have not met yet. And so on.

::flow The rings around Anna
Anna:hl@0,1 | Ben:ok@1.3,0 | Cara:ok@1.3,2 | Dev:lb@2.6,0 | Eve:lb@2.6,2 | Finn:x@3.9,1
Anna -- Ben: 1st
Anna -- Cara: 1st
Ben -- Dev: 2nd
Cara -- Eve: 2nd
Dev -- Finn: 3rd
Eve -- Finn
Ben -- Cara
::

::steps The search goes ring by ring
Start with Anna | ring 0 is Anna, marked as seen | seen 1
Everybody connected with ring 0 | Ben, Cara. New ones only | seen 3
Everybody connected with ring 1 | Dev, Eve. Anna, Ben and Cara were seen before | seen 5
Everybody connected with ring 2 | Finn, only once, although two people know Finn | seen 6
::

This is **breadth first search**. The mark "seen" is important: without it you would run in circles between Ben and Cara. The first time you meet a person is always the shortest way.

## Write
```java
import java.util.*;
import java.util.function.Predicate;

enum Status { PENDING, ACCEPTED, DECLINED, WITHDRAWN }

class Request {
    final String from, to, note;
    private Status status = Status.PENDING;
    Request(String from, String to, String note) {
        this.from = from;
        this.to = to;
        this.note = note;
    }
    // true only if this call changed something
    boolean close(Status end) {
        if (status != Status.PENDING) return false;
        status = end;
        return true;
    }
    Status status() { return status; }
}

record Field(String text, int upTo) { }     // up to which ring it can be seen

class Profile {
    static final int CONTACTS = 1, EVERYBODY = 99;
    final String name;
    private final Map<String, Field> fields = new LinkedHashMap<>();

    Profile(String name) { this.name = name; }

    Profile set(String field, String text, int upTo) {
        fields.put(field, new Field(text, upTo));
        return this;
    }
    List<String> visibleFrom(int ring) {
        List<String> lines = new ArrayList<>();
        fields.forEach((field, f) -> {
            if (ring <= f.upTo()) lines.add(field + ": " + f.text());
        });
        return lines;
    }
    boolean has(String field, String word) {
        return fields.containsKey(field) && fields.get(field).text().contains(word);
    }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum, auto
from threading import RLock

class Status(Enum):
    PENDING = auto()
    ACCEPTED = auto()
    DECLINED = auto()
    WITHDRAWN = auto()

@dataclass
class Request:
    sender: str
    to: str
    note: str
    status: Status = Status.PENDING

    def close(self, end: Status) -> bool:
        """True only if this call changed something"""
        if self.status is not Status.PENDING:
            return False
        self.status = end
        return True

@dataclass(frozen=True)
class Field:
    text: str
    up_to: int              # up to which ring it can be seen

class Profile:
    CONTACTS = 1
    EVERYBODY = 99

    def __init__(self, name: str) -> None:
        self.name = name
        self._fields: dict[str, Field] = {}

    def set(self, field: str, text: str, up_to: int) -> "Profile":
        self._fields[field] = Field(text, up_to)
        return self

    def visible_from(self, ring: int) -> list[str]:
        return [f"{field}: {f.text}" for field, f in self._fields.items()
                if ring <= f.up_to]

    def has(self, field: str, word: str) -> bool:
        return field in self._fields and word in self._fields[field].text
```

`set` gives the profile back, so you can write one call after the other, as with a [Builder](builder.html). The rule "who may see it" is only a **number** beside the text. So one comparison does the work of many `if` lines:

::stack Ben's profile, three viewers
cols: field, up to ring | Anna, ring 1 | Eve, ring 2 | a stranger
{good} headline, all | sees it | sees it | sees it
{tcp} city, up to 2 | sees it | sees it | hidden
{hot} email, up to 1 | sees it | hidden | hidden
::

```java
class WorkNetwork {
    private static final int FAR = 9;           // not within three steps
    private final Map<String, Profile> profiles = new TreeMap<>();
    private final Map<String, Set<String>> contacts = new HashMap<>();
    private final Map<String, Request> requests = new HashMap<>();

    synchronized Profile join(String name) {
        contacts.put(name, new TreeSet<>());
        profiles.put(name, new Profile(name));
        return profiles.get(name);
    }
    synchronized void ask(String from, String to, String note) {
        Request old = requests.get(from + ">" + to);
        if (old != null && old.status() != Status.WITHDRAWN)
            throw new IllegalStateException("you asked " + to + " before");
        requests.put(from + ">" + to, new Request(from, to, note));
    }
    synchronized boolean answer(String from, String to, boolean yes) {
        Request r = requests.get(from + ">" + to);
        if (r == null || !r.close(yes ? Status.ACCEPTED : Status.DECLINED)) return false;
        if (yes) {
            contacts.get(from).add(to);
            contacts.get(to).add(from);
        }
        return true;
    }
    // everybody within three steps, with the number of steps
    synchronized Map<String, Integer> rings(String from) {
        Map<String, Integer> seen = new HashMap<>(Map.of(from, 0));
        Deque<String> next = new ArrayDeque<>(List.of(from));
        while (!next.isEmpty()) {
            String person = next.poll();
            int ring = seen.get(person) + 1;
            if (ring > 3) break;
            for (String c : contacts.get(person))
                if (seen.putIfAbsent(c, ring) == null) next.add(c);
        }
        return seen;
    }
    synchronized List<String> view(String who, String name) {
        return profiles.get(name).visibleFrom(rings(who).getOrDefault(name, FAR));
    }
    synchronized List<String> find(String who, Predicate<Profile> wanted) {
        Map<String, Integer> rings = rings(who);
        return profiles.values().stream().filter(wanted).map(p -> p.name)
            .sorted(Comparator.comparing(name -> rings.getOrDefault(name, FAR))).toList();
    }
}
```
```python
FAR = 9                     # not within three steps

class WorkNetwork:
    def __init__(self) -> None:
        self._profiles: dict[str, Profile] = {}
        self._contacts: dict[str, set[str]] = {}
        self._requests: dict[tuple[str, str], Request] = {}
        self._lock = RLock()

    def join(self, name: str) -> Profile:
        with self._lock:
            self._contacts[name] = set()
            self._profiles[name] = Profile(name)
            return self._profiles[name]

    def ask(self, sender: str, to: str, note: str) -> None:
        with self._lock:
            old = self._requests.get((sender, to))
            if old and old.status is not Status.WITHDRAWN:
                raise ValueError(f"you asked {to} before")
            self._requests[sender, to] = Request(sender, to, note)

    def answer(self, sender: str, to: str, yes: bool) -> bool:
        with self._lock:
            r = self._requests.get((sender, to))
            if r is None or not r.close(Status.ACCEPTED if yes else Status.DECLINED):
                return False
            if yes:
                self._contacts[sender].add(to)
                self._contacts[to].add(sender)
            return True

    def rings(self, start: str) -> dict[str, int]:
        """everybody within three steps, with the number of steps"""
        with self._lock:
            seen = {start: 0}
            ring = [start]
            for steps in (1, 2, 3):
                found = {c for person in ring for c in self._contacts[person]}
                ring = [c for c in found if c not in seen]
                seen.update(dict.fromkeys(ring, steps))
            return seen

    def view(self, who: str, name: str) -> list[str]:
        with self._lock:
            return self._profiles[name].visible_from(self.rings(who).get(name, FAR))

    def find(self, who: str, wanted: Callable[[Profile], bool]) -> list[str]:
        with self._lock:
            rings = self.rings(who)
            names = sorted(p.name for p in self._profiles.values() if wanted(p))
            return sorted(names, key=lambda name: rings.get(name, FAR))
```

```java
WorkNetwork net = new WorkNetwork();
for (String name : List.of("Anna", "Cara", "Dev", "Eve", "Finn", "Gina"))
    net.join(name).set("job", "Developer", Profile.EVERYBODY);
net.join("Ben").set("job", "Plumber", Profile.EVERYBODY)
    .set("city", "Bern", 2).set("email", "ben@mail.example", Profile.CONTACTS);
net.join("Hugo").set("job", "Plumber", Profile.EVERYBODY);

String[][] pairs = { { "Anna", "Ben" }, { "Anna", "Cara" }, { "Ben", "Dev" },
    { "Cara", "Eve" }, { "Dev", "Finn" }, { "Eve", "Finn" }, { "Ben", "Cara" } };
for (String[] p : pairs) {
    net.ask(p[0], p[1], "Hello!");
    net.answer(p[0], p[1], true);
}
boolean again = net.answer("Anna", "Ben", true);
System.out.println("second yes counts: " + (again ? "yes" : "no"));
net.ask("Anna", "Gina", "Hello!");
net.answer("Anna", "Gina", false);
try { net.ask("Anna", "Gina", "Please!"); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }

for (String who : List.of("Anna", "Eve", "Hugo"))
    System.out.println(who + " sees " + String.join(", ", net.view(who, "Ben")));
Map<String, Integer> rings = net.rings("Anna");
System.out.println("Eve " + rings.get("Eve") + ", Finn " + rings.get("Finn"));
System.out.println(String.join(", ", net.find("Finn", p -> p.has("job", "Plumber"))));
```
```python
net = WorkNetwork()
for name in ("Anna", "Cara", "Dev", "Eve", "Finn", "Gina"):
    net.join(name).set("job", "Developer", Profile.EVERYBODY)
ben = net.join("Ben").set("job", "Plumber", Profile.EVERYBODY)
ben.set("city", "Bern", 2).set("email", "ben@mail.example", Profile.CONTACTS)
net.join("Hugo").set("job", "Plumber", Profile.EVERYBODY)

for a, b in (("Anna", "Ben"), ("Anna", "Cara"), ("Ben", "Dev"), ("Cara", "Eve"),
             ("Dev", "Finn"), ("Eve", "Finn"), ("Ben", "Cara")):
    net.ask(a, b, "Hello!")
    net.answer(a, b, True)
again = net.answer("Anna", "Ben", True)
print("second yes counts:", "yes" if again else "no")
net.ask("Anna", "Gina", "Hello!")
net.answer("Anna", "Gina", False)
try:
    net.ask("Anna", "Gina", "Please!")
except ValueError as error:
    print(error)

for who in ("Anna", "Eve", "Hugo"):
    print(who, "sees", ", ".join(net.view(who, "Ben")))
rings = net.rings("Anna")
print(f"Eve {rings['Eve']}, Finn {rings['Finn']}")
print(", ".join(net.find("Finn", lambda p: p.has("job", "Plumber"))))
```
```text
second yes counts: no
you asked Gina before
Anna sees job: Plumber, city: Bern, email: ben@mail.example
Eve sees job: Plumber, city: Bern
Hugo sees job: Plumber
Eve 2, Finn 3
Ben, Hugo
```

Finn finds Ben first, because Ben is two steps away and Hugo is not connected at all.

## Change
Rings grow very fast. With 300 contacts each, ring 2 can hold 90,000 people and ring 3 up to 27 million. If you only want to know the distance between **two** people, start from both sides and stop where the rings meet.

::bars People to look at for "are they three steps apart?"
scale: log
from one side, 3 rings | up to 27 million | 27000000 | hot
from both sides, 2 rings and 1 ring | up to 90,600 | 90600 | good
::

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Hide the city | set its number to 1, no new code
{good} A note "Ben said yes" | a listener, told after the lock is free
{tcp} "Who can introduce me?" | the search also remembers from whom it came, then walk back
{tcp} Profiles with 30 optional fields | the map takes them. For a fixed list use a [Builder](builder.html)
{warm} Block a person | a check before `ask` and before `view`
{hot} Millions of members | rings 1 and 2 are computed ahead and kept for some hours
::

## How to say it
> "A request is an object, because it has a note, a state and must be remembered after a no. Only a pending request can be closed, so two clicks do no harm. The network is a map from name to a set of contacts. The distance comes from a breadth first search, ring by ring, up to three. Each field of a profile carries a number up to which ring it is visible, so privacy is one comparison."

## The official words
| They say | It means |
| **Degree of separation** | How many steps lie between two people |
| **BFS** | Short for breadth first search |
| **Bidirectional search** | Start from both people and stop where the rings meet |
| **Graph, node, edge** | The network, a person in it, and the line between two people |
| **Shortest path** | The way with the fewest steps |
| **Access control** | The rule for who may see what |

!! When a request has a note, a state and a memory, make it a class.
!! Breadth first search goes ring by ring. The first meeting is the shortest way.
!! Visibility is data beside the field: one number, one comparison.

?? Why is the request a class here and only a name in a set in the social network?
Here it has a note, four states, and must be kept after a "no". When a thing has data and rules of its own, it becomes a class.
?? Ben accepts the same request on two devices. Why does nothing go wrong?
Only a request that is PENDING can be closed. The second click finds ACCEPTED, gets the answer false and changes nothing.
?? What happens in the ring search without the mark "seen"?
Ben and Cara know each other, so the search would go from Ben to Cara and back for ever, and people would get wrong, larger distances.
?? How is "only my contacts see my email" stored?
The email field carries the number 1. A viewer in ring 1 passes the test "ring is not bigger than 1", all others do not.
?? Why start from both sides when only two people are compared?
The rings grow about 300 times with each step. Two small searches that meet in the middle touch far fewer people than one big one.
