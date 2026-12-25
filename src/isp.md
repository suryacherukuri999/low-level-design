title: I: many small promises instead of one big one
sum: Why nobody should depend on methods they never call, and how to cut a fat interface into roles.
words: isp interface segregation principle fat interface role interface small interfaces not supported client split interface protocol solid i
code: bad good good
---
The **interface segregation principle** says: *no class should be forced to depend on methods it does not use.* "Segregation" only means "separation". In simple words: **cut big interfaces into small ones, so that everybody signs and sees only what they need.**

> ex: The contract with everything|You want to rent a flat. The contract also says that you must feed the neighbour's cat, cut the grass and play the piano. You only want the flat! So you sign, and then write "does not play the piano" on a piece of paper at the door. Three small contracts would have been better.

## The problem: the fat interface
A smart home app starts with one interface for "a device". It should be able to do everything.

::uml One interface, half of the methods make no sense
interface Device:bad@1,0 | + on() | + off() | + setBrightness(percent) | + setDegrees(d) | + readDegrees()
Lamp@0,1 | + on() | + off() | + setBrightness(p) | ! + setDegrees(d) | ! + readDegrees()
Plug@1,1 | + on() | + off() | ! + setBrightness(p) | ! + setDegrees(d) | ! + readDegrees()
Thermometer@2,1 | ! + on() | ! + off() | ! + setBrightness(p) | ! + setDegrees(d) | + readDegrees()
Lamp ..|> Device
Plug ..|> Device
Thermometer ..|> Device
::

Everything in red had to be written, but means nothing.

```java
interface Device {
    void on();
    void off();
    void setBrightness(int percent);
    void setDegrees(double d);
    double readDegrees();
}

class Plug implements Device {
    @Override public void on() { System.out.println("plug on"); }
    @Override public void off() { System.out.println("plug off"); }
    @Override public void setBrightness(int percent) { }                 // silently nothing
    @Override public void setDegrees(double d) {
        throw new UnsupportedOperationException();
    }
    @Override public double readDegrees() { return 0; }                  // a lie
}

Device d = new Plug();
d.on();
System.out.println("room: " + d.readDegrees() + " degrees");
```
```python
from abc import ABC, abstractmethod

class Device(ABC):
    @abstractmethod
    def on(self) -> None: ...
    @abstractmethod
    def off(self) -> None: ...
    @abstractmethod
    def set_brightness(self, percent: int) -> None: ...
    @abstractmethod
    def set_degrees(self, d: float) -> None: ...
    @abstractmethod
    def read_degrees(self) -> float: ...

class Plug(Device):
    def on(self) -> None:
        print("plug on")

    def off(self) -> None:
        print("plug off")

    def set_brightness(self, percent: int) -> None:
        pass  # silently nothing

    def set_degrees(self, d: float) -> None:
        raise NotImplementedError

    def read_degrees(self) -> float:
        return 0.0  # a lie

d: Device = Plug()
d.on()
print(f"room: {d.read_degrees()} degrees")
```
```text
plug on
room: 0.0 degrees
```

Three kinds of damage: methods that do nothing, methods that throw, and, worst of all, a plug that says "it is 0.0 degrees in here". The heating believes it and goes to full power. This also breaks [the letter L](lsp.html).

There is a quieter damage too. When somebody adds `setColour` to `Device`, **every** device class must be opened, also the thermometer.

::flow A new method for one lamp wakes up everybody
setColour for lamps:hl@0,1
Device:x@1.3,1
Lamp:ok@2.6,0 | Plug:x@2.6,1 | Thermometer:x@2.6,2
setColour for lamps > Device: added
Device > Lamp: useful
Device > Plug: must change
Device > Thermometer: must change
::

## The cure: cut by role
Look at the **users** of the interface, not at the devices. Who calls what?

::tables Who calls which method?
[calls] user, on / off, brightness, read degrees
Light switch in the app, yes, yes, no
"All off" button, yes, no, no
Heating control, no, no, yes
::

Three groups, so three small interfaces. Such an interface is called a **role**: it describes one thing that somebody can do.

::uml Each class signs only what it can do
interface Switchable:ok@0.2,0 | + on() | + off()
interface Dimmable:ok@1.3,0 | + brightness(p)
interface TemperatureSource:ok@2.5,0 | + degrees(): double
Plug@0,1 | Lamp@1,1 | Thermometer@2.5,1
Plug ..|> Switchable
Lamp ..|> Switchable
Lamp ..|> Dimmable
Thermometer ..|> TemperatureSource
::

```java
import java.util.*;

interface Switchable { void on(); void off(); }
interface Dimmable { void brightness(int percent); }
interface TemperatureSource { double degrees(); }

class Plug implements Switchable {
    @Override public void on() { System.out.println("plug on"); }
    @Override public void off() { System.out.println("plug off"); }
}

class Lamp implements Switchable, Dimmable {
    @Override public void on() { System.out.println("lamp on"); }
    @Override public void off() { System.out.println("lamp off"); }
    @Override public void brightness(int percent) {
        System.out.println("lamp at " + percent + "%");
    }
}

class Thermometer implements TemperatureSource {
    @Override public double degrees() { return 18.5; }
}
```
```python
from abc import ABC, abstractmethod

class Switchable(ABC):
    @abstractmethod
    def on(self) -> None: ...
    @abstractmethod
    def off(self) -> None: ...

class Dimmable(ABC):
    @abstractmethod
    def brightness(self, percent: int) -> None: ...

class TemperatureSource(ABC):
    @abstractmethod
    def degrees(self) -> float: ...

class Plug(Switchable):
    def on(self) -> None:
        print("plug on")

    def off(self) -> None:
        print("plug off")

class Lamp(Switchable, Dimmable):
    def on(self) -> None:
        print("lamp on")

    def off(self) -> None:
        print("lamp off")

    def brightness(self, percent: int) -> None:
        print(f"lamp at {percent}%")

class Thermometer(TemperatureSource):
    def degrees(self) -> float:
        return 18.5
```

The users now ask for exactly the role they need:

```java
class AllOffButton {
    void press(List<Switchable> things) { for (Switchable s : things) s.off(); }
}

class Heating {
    private final TemperatureSource source;
    Heating(TemperatureSource source) { this.source = source; }
    String decide() { return source.degrees() < 20 ? "heat" : "wait"; }
}

Lamp lamp = new Lamp();
lamp.on();
lamp.brightness(40);
new AllOffButton().press(List.of(lamp, new Plug()));
System.out.println(new Heating(new Thermometer()).decide());
System.out.println(new Heating(() -> 22.0).decide());
```
```python
class AllOffButton:
    def press(self, things: list[Switchable]) -> None:
        for s in things:
            s.off()

class Heating:
    def __init__(self, source: TemperatureSource) -> None:
        self._source = source

    def decide(self) -> str:
        return "heat" if self._source.degrees() < 20 else "wait"

class WarmRoom(TemperatureSource):
    def degrees(self) -> float:
        return 22.0

lamp = Lamp()
lamp.on()
lamp.brightness(40)
AllOffButton().press([lamp, Plug()])
print(Heating(Thermometer()).decide())
print(Heating(WarmRoom()).decide())
```
```text
lamp on
lamp at 40%
lamp off
plug off
heat
wait
```

Look at the last line of the demo: for a test, a false thermometer needs **one** method. With the fat interface it would need five. In Java an interface with one method can even be written as a small arrow function.

A plug can no longer be given to the heating:

::useq The wrong device cannot even get in
You:actor | heating: Heating | t: Thermometer
0>1: new Heating(plug)
1-->0: compiler: no!
0: a plug is no TemperatureSource
0>1: new Heating(t)
1-->0: ready
0>1: decide()
1>2: degrees()
2-->1: 18.5
1-->0: "heat"
::

## How small is too small?
Ten interfaces with one method each are also hard to read. A good size: **methods that are always used together stay together.** `on` without `off` makes no sense, so they are one role.

::stack From too big to too small
cols: | Interface | Problem
{hot} Too big | `Device` with 5 methods | Empty methods, errors, lies
{good} Right | `Switchable` with `on` and `off` | None. One role, one name
{warm} Too small | `CanSwitchOn`, `CanSwitchOff` | Everybody always needs both
::

## I and S are cousins
Both say "one job". **S** looks at a class from inside: why does it change? **I** looks at an interface from outside: who calls it? The class `Lamp` may sign two roles and still have one job: to be a lamp.

Real libraries do the same. In Java, a list signs `Iterable`, `Collection` and `List`: a loop only needs the first one. In Python, `collections.abc` has `Iterable`, `Sized` and `Container` with one method each.

> tip: In a design question|Write the interface when you see the **caller**. "The payment service must ask for a price, so I need `Priced` with one method." Then it can never become fat.

## The official words
| They say | It means |
| **ISP (interface segregation principle)** | Nobody depends on methods that they never call |
| **Client** | The code that calls the interface, such as the heating |
| **Role interface** | A small interface for one kind of caller |
| **Interface pollution** | Methods in an interface that most classes do not need |
| **Protocol** | Python's interface that needs no signing |

!! Nobody should depend on methods they never call.
!! I cut interfaces by the needs of the callers, not by the things that implement them.
!! Methods that are always used together stay in one interface.

?? What is a fat interface?
An interface with methods for many different users, so that most classes need only a part of it.
?? How do you see in the code that an interface is too fat?
Classes have empty methods, return invented values or throw "not supported".
?? By what do you cut: by the devices or by the callers?
By the callers. Each group of callers gets a small interface with just its methods.
?? Why are `on` and `off` not two interfaces?
Everybody who needs one also needs the other. Splitting would only add names.
?? What is the difference between S and I?
S asks why a class changes. I asks what the users of an interface really need to see.
