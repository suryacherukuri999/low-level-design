title: Aggregation: a group has members
sum: The line with the empty diamond: a whole that has parts, while the parts could also live without it.
words: aggregation has-a whole part hollow diamond empty diamond aggregation vs composition shared members team independent lifecycle weak ownership
code: band band
---
**Aggregation** is a special association: one object is a **whole**, the others are its **members**. But the whole did not make the members, and they go on living when the whole ends.

> ex: A band and its musicians|Four musicians form a band. One day the band breaks up. The musicians are still there, and the bass player has been playing in a second band for years.

## What makes it different from a plain association?
In a plain association nobody is "the whole": a tour is not made of guides. In an aggregation you can say "**consists of**" or "**is a group of**": the band consists of musicians.

::uml The empty diamond stands at the whole
Band:hl@0,0 | - name: String | - members: List | + join(musician) | + leave(musician)
Musician@1.4,0 | - name: String | - instrument: String
Band * o--> 0..* Musician: has
::

Read the line from the diamond: *a band has many musicians, and one musician can be in many bands.*

::uml As objects: Dev plays in two bands
object owls: Band@0,0 | name = "Night Owls"
object lamps: Band@2,0 | name = "Red Lamps"
object anna: Musician@0,1 | instrument = "drums"
object dev: Musician:hl@1,1 | instrument = "bass"
object eve: Musician@2,1 | instrument = "voice"
owls: Band o--> anna: Musician
owls: Band o--> dev: Musician
lamps: Band o--> dev: Musician
lamps: Band o--> eve: Musician
::

## In code: the members come from outside
```java
import java.util.*;

record Musician(String name, String instrument) {}

class Band {
    private final String name;
    private final List<Musician> members = new ArrayList<>();

    Band(String name) { this.name = name; }

    void join(Musician m) {
        if (members.contains(m))
            throw new IllegalStateException(m.name() + " is already in");
        members.add(m);
    }
    void leave(Musician m) { members.remove(m); }
    int size() { return members.size(); }

    String poster() {
        StringBuilder text = new StringBuilder(name + ":");
        for (Musician m : members) text.append(" ").append(m.name());
        return text.toString();
    }
}
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Musician:
    name: str
    instrument: str

class Band:
    def __init__(self, name: str) -> None:
        self._name = name
        self._members: list[Musician] = []

    def join(self, m: Musician) -> None:
        if m in self._members:
            raise RuntimeError(f"{m.name} is already in")
        self._members.append(m)

    def leave(self, m: Musician) -> None:
        self._members.remove(m)

    def size(self) -> int:
        return len(self._members)

    def poster(self) -> str:
        return f"{self._name}: " + " ".join(m.name for m in self._members)
```

The important line is `join(Musician m)`: the musician already exists and is **handed in**. The band never writes `new Musician(...)`.

```java
Musician anna = new Musician("Anna", "drums");
Musician dev = new Musician("Dev", "bass");
Band owls = new Band("Night Owls");
Band lamps = new Band("Red Lamps");
owls.join(anna);
owls.join(dev);
lamps.join(dev);

owls = null;                                  // the band breaks up
System.out.println(lamps.poster());
System.out.println(anna.name() + " still plays the " + anna.instrument());
```
```python
anna = Musician("Anna", "drums")
dev = Musician("Dev", "bass")
owls = Band("Night Owls")
lamps = Band("Red Lamps")
owls.join(anna)
owls.join(dev)
lamps.join(dev)

del owls                                      # the band breaks up
print(lamps.poster())
print(f"{anna.name} still plays the {anna.instrument}")
```
```text
Red Lamps: Dev
Anna still plays the drums
```

::lanes The band ends, the musicians go on
x: 2019, 2021, 2023, 2025, 2027
lane Night Owls :: 1-3 the band:cool; 3-4 gone:dim
lane Anna :: 0-4 plays the drums all the time:ok
lane Dev :: 0-4 plays the bass all the time:ok
mark 3: the band breaks up
::

## Shared members need a decision
Because a member can be in two groups, a change is seen by both. If Dev breaks an arm, both bands have a problem. That is right here, because it is the same person. But think about it each time:

::stack Share the object, or copy it?
cols: Question | Share the same object | Copy the data
{plain} When something changes | All groups see it at once | Each group keeps its old state
{plain} Good for | People, rooms, songs in a playlist | Prices in an old order, an address on a sent parcel
{plain} Danger | A surprise change from the other side | Data that is out of date
::

> warn: A price in an old order|If an order points to the product and the product becomes more expensive tomorrow, the old order changes too. For such things copy the price at the moment of buying. The product is then only linked for its name and picture.

## Aggregation, association or composition?
::stack Three neighbours
cols: | Association | Aggregation | [Composition](composition.html)
{plain} Sentence | "knows" | "has, is a group of" | "is made of, owns"
{plain} Sign | plain line | empty diamond | filled diamond
{plain} Who makes the part? | somebody else | somebody else | the whole itself
{plain} Can the part be shared? | yes | yes | no
{plain} The whole ends. The part ... | lives on | lives on | ends too
{plain} Example | tour and guide | band and musicians | recipe and its steps
::

::activity Which one is it?
s:start@0,0
Is one of them a whole with parts?:d@1,0
Association@2,0
Do the parts die with the whole?:d@1,1
Composition:ok@2,1
Aggregation:hl@1,2
s > Is one of them a whole with parts?
Is one of them a whole with parts? > Association: no
Is one of them a whole with parts? > Do the parts die with the whole?: yes
Do the parts die with the whole? > Composition: yes
Do the parts die with the whole? > Aggregation: no
::

## Honest words about this line
In code, association and aggregation look **the same**: a field with a reference or a list. James Rumbaugh, one of the three inventors of UML, called the empty diamond a *placebo*: it feels good, but it does little. Many teams never draw it. So do not spend minutes on it in an interview. If you are not sure, draw a plain line. Nobody will complain.

What does matter, and what the interviewer listens for, is the question behind it: **who creates the part, who may share it, and what happens to it at the end?**

::flow Three questions that matter more than the diamond
Who creates it?:p@0,0 | Who else uses it?:p@1,0 | What if the whole is deleted?:p@2,0
The band: no,^it is handed in:ok@0,1 | Another band^too:ok@1,1 | The musician^stays:ok@2,1
Who creates it? > The band: no,^it is handed in
Who else uses it? > Another band^too
What if the whole is deleted? > The musician^stays
::

> tip: More pairs to practise|Playlist and songs, team and players, shopping list and products, library and members. In each case: delete the first, and the second is still useful.

## The official words
| They say | It means |
| **Hollow diamond** | Another name for the empty diamond |
| **Lifecycle** | The time from making an object to its end. Here each has its own |
| **Weak ownership** | The band has members, but it does not own them |
| **Whole-part relationship** | One object consists of others, like a band and its musicians |
| **Snapshot** | A copy of the data at one moment, such as the price in an old order |

!! Aggregation means: a whole has parts, but it did not create them and they survive it.
!! In code it looks like any association. The meaning lies in who creates the part and who may share it.
!! If I am not sure about the empty diamond, I draw a plain line and say in words who owns what.

?? Which sign does aggregation have, and where does it stand?
An empty diamond at the end of the whole, for example at the band.
?? How do you see aggregation in code?
The whole receives finished objects from outside, for example with `join(musician)`. It does not create them.
?? Can one part belong to two wholes?
Yes. A bass player can play in two bands. In a composition this is not possible.
?? What happens to the parts when the whole is deleted?
They stay. Only the connection is gone.
?? Why should an order not simply point to the current price of a product?
The price may change later, and then old orders would change too. The order needs its own copy of the price.
