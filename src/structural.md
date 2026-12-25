title: Putting objects together: one family, seven patterns
sum: Wrap it, hide it, share it or nest it. Which of the seven structural patterns answers which question.
words: structural patterns adapter facade decorator composite proxy bridge flyweight difference wrapper which one compare
code: same
---
The structural patterns answer the question: **how do I combine objects so that something bigger comes out, and it is still easy to change?** Nearly all of them use the same simple trick: one object holds another one ([composition](composition.html)) and passes calls on. What differs is the **reason**.

> ex: Things around a cup of coffee|A plastic lid keeps it warm (adds something). A sleeve lets you hold it (makes it fit your hand). The person at the counter gives it only to you (controls the way to it). Three things wrap the same cup, for three different reasons.

## Seven questions
::stack The family
cols: Pattern | The question | Everyday picture
{eth} [Adapter](adapter.html) | It has the wrong plug. How do I use it anyway? | Travel plug
{tcp} [Facade](facade.html) | It is complicated. Can I have one button? | Remote control "watch a film"
{good} [Decorator](decorator.html) | How do I add something without touching it? | Lid, sleeve, sugar
{warm} [Composite](composite.html) | How do I treat one thing and a group alike? | A box with boxes in it
{hot} [Proxy](proxy.html) | Who stands in front of the real one? | Doorkeeper
{app} [Bridge](bridge.html) | Two things vary. How do I avoid every combination? | Handles and tool heads
{plain} [Flyweight](flyweight.html) | A million objects. How do I save memory? | One stamp, a million letters
::

## Four of them wrap one object
Adapter, decorator, proxy and facade look very similar in a drawing. Look at two things: is the **plug** in front the same as behind? And **what** happens in between?

::flow The same plug in front and behind?
You:c@0,0 | Adapter:hl@1.2,0 | Fahrenheit thing:s@2.6,0
You#2:c@0,1 | Decorator:hl@1.2,1 | Sender:s@2.6,1
You#3:c@0,2 | Proxy:hl@1.2,2 | Map server:s@2.6,2
You > Adapter: celsius()
Adapter > Fahrenheit thing: readF()
You#2 > Decorator: send()
Decorator > Sender: log + send()
You#3 > Proxy: tile()
Proxy > Map server: tile(), if allowed
::

::tables Four wrappers side by side
[wrappers] pattern, plug in front, what it does, how many behind
Adapter, another one, translates, one
Decorator, the same, adds something, one
Proxy, the same, controls the way, one
Facade, a new simple one, orders the steps, several
::

## The same three lines of code
Here you see how thin the difference is. One small interface, one real thing, two wrappers with different reasons:

```java
interface Door { String open(String who); }

class RealDoor implements Door {
    @Override public String open(String who) { return "door opens for " + who; }
}

class BellDoor implements Door {                           // decorator: adds something
    private final Door inner;
    BellDoor(Door inner) { this.inner = inner; }
    @Override public String open(String who) { return "ding! " + inner.open(who); }
}

class GuardedDoor implements Door {                        // proxy: controls the way
    private final Door inner;
    GuardedDoor(Door inner) { this.inner = inner; }
    @Override public String open(String who) {
        return who.equals("Eve") ? "Eve stays outside" : inner.open(who);
    }
}

Door door = new BellDoor(new GuardedDoor(new RealDoor()));
System.out.println(door.open("Anna"));
System.out.println(door.open("Eve"));
```
```python
from abc import ABC, abstractmethod

class Door(ABC):
    @abstractmethod
    def open(self, who: str) -> str: ...

class RealDoor(Door):
    def open(self, who: str) -> str:
        return f"door opens for {who}"

class BellDoor(Door):  # decorator: adds something
    def __init__(self, inner: Door) -> None:
        self._inner = inner

    def open(self, who: str) -> str:
        return "ding! " + self._inner.open(who)

class GuardedDoor(Door):  # proxy: controls the way
    def __init__(self, inner: Door) -> None:
        self._inner = inner

    def open(self, who: str) -> str:
        return "Eve stays outside" if who == "Eve" else self._inner.open(who)

door: Door = BellDoor(GuardedDoor(RealDoor()))
print(door.open("Anna"))
print(door.open("Eve"))
```
```text
ding! door opens for Anna
ding! Eve stays outside
```

::uml Both wrappers are doors, and both hold a door
interface Door@1,0 | + open(who): String
RealDoor@0,1 | BellDoor:new@1,1 | - inner: Door | GuardedDoor:new@2,1 | - inner: Door
RealDoor ..|> Door
BellDoor ..|> Door
GuardedDoor ..|> Door
BellDoor o--> Door: holds
GuardedDoor o--> Door: holds
::

The bell rings also for Eve, because it stands in front of the guard. **The order of wrapping matters.** If you swap the two, Eve does not even ring the bell.

::wrap Which layer is outside?
Bell outside | bell:tcp, guard:hot, door:good
Guard outside | guard:hot, bell:tcp, door:good
::

## The other three
**Composite**: a group that behaves like one thing. Think of trees: folders, menus, parcels in parcels.

::tree A group and a single thing answer the same question
Folder, 9 files*
  Folder, 8 files
  letter.txt, 1 file
::

**Bridge**: two lists of kinds that can be combined freely, such as *urgent, normal* and *SMS, email*. Without it you write one class for every pair.

**Flyweight**: many objects share the part that is the same for all. A map with a million pins has one picture of a pin, not a million.

::bars Classes for 3 kinds of messages and 4 ways to send them
Every pair is a class | 12 | 12 | hot
Bridge, two short lists | 7 | 7 | good
::

3 × 4 = 12 pairs, but only 3 + 4 = 7 classes when the two lists are separate.

## How to choose
::steps Ask in this order
Is the plug wrong? | A library speaks another language than you | Adapter
Is it only complicated? | Many steps, always in the same order | Facade
Must something be added, sometimes? | Log, retry, a discount | Decorator
Must somebody control the way? | Rights, cache, load it later | Proxy
Is it a tree? | Groups in groups | Composite
Do two lists multiply? | Kinds × ways | Bridge
::

> tip: What interviews ask|Decorator, adapter, facade, composite and proxy come up often. The favourite question is "decorator or proxy?". Answer with the reason: "It adds a retry, so it is a decorator. It only decides who may pass, so it is a proxy."

## The official words
| They say | It means |
| **Delegation** | The outer object lets the inner one do the work |
| **Client** | The code that calls the outer object |
| **Transparent** | The caller does not notice the wrapper, because the plug is the same |
| **Adaptee** | The strange thing behind an adapter |

!! Structural patterns combine objects by holding them, not by inheriting from them.
!! Adapter changes the plug, decorator adds, proxy controls, facade makes it simple.
!! When you stack wrappers, the order matters.

?? What do adapter, decorator and proxy have in common?
Each one holds another object and passes calls on to it.
?? How do you tell a decorator from a proxy?
By the reason. A decorator adds something, a proxy controls the way to the real object.
?? Which wrapper has a different interface than the thing behind it?
The adapter. It translates from the interface you want to the one that exists.
?? Why does the bell ring for Eve in the example?
The bell layer is outside of the guard layer, so it runs first.
?? Which pattern helps when 3 kinds and 4 ways would give 12 classes?
The bridge. It keeps two short lists, 7 classes in total.
